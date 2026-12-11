import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const entryResponseSchema = {
  type: Type.OBJECT,
  properties: {
    intent: {
      type: Type.STRING,
      description: 'One of: purchase, sale, check, unknown',
    },
    replyEn: {
      type: Type.STRING,
      description: 'Short, warm, action-oriented reply in clear English (max 2 sentences).',
    },
    replyHi: {
      type: Type.STRING,
      description: 'Short, warm, action-oriented reply in natural Hinglish or Hindi (max 2 sentences).',
    },
    entries: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            description: 'One of: purchase, sale',
          },
          name: {
            type: Type.STRING,
            description: 'Clean product name in English/common Indian retail format, e.g., "Amul Masti Dahi", "Parle-G Biscuit", "Harvest Bread", "Maggi Noodles".',
          },
          localName: {
            type: Type.STRING,
            description: 'Common Hindi or local word, e.g., "dahi", "bread", "doodh", "paneer", "makkhan".',
          },
          quantity: {
            type: Type.NUMBER,
            description: 'Positive numeric quantity mentioned.',
          },
          unit: {
            type: Type.STRING,
            description: 'Unit such as pkts, cups, loaves, pcs, liters, kg, strips.',
          },
          category: {
            type: Type.STRING,
            description: 'One of: dairy, bakery, packaged, staples, beverages, medical',
          },
          unitPrice: {
            type: Type.NUMBER,
            description: 'Optional MRP in INR if mentioned or standard Indian retail MRP estimate.',
          },
          explicitExpiryIso: {
            type: Type.STRING,
            description: 'Optional YYYY-MM-DD expiry date ONLY if the shopkeeper explicitly stated a date; otherwise empty string "".',
          },
        },
        required: ['action', 'name', 'localName', 'quantity', 'unit', 'category', 'unitPrice', 'explicitExpiryIso'],
      },
    },
  },
  required: ['intent', 'replyEn', 'replyHi', 'entries'],
};

const billResponseSchema = {
  type: Type.OBJECT,
  properties: {
    supplierName: {
      type: Type.STRING,
      description: 'Supplier or wholesaler name printed on the bill, or "Wholesale Supplier" if unclear.',
    },
    summaryEn: {
      type: Type.STRING,
      description: 'Short 1-sentence English confirmation of extracted items.',
    },
    summaryHi: {
      type: Type.STRING,
      description: 'Short 1-sentence Hinglish confirmation of extracted items.',
    },
    entries: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          localName: { type: Type.STRING },
          quantity: { type: Type.NUMBER },
          unit: { type: Type.STRING },
          category: { type: Type.STRING },
          unitPrice: { type: Type.NUMBER },
          explicitExpiryIso: { type: Type.STRING },
        },
        required: ['name', 'localName', 'quantity', 'unit', 'category', 'unitPrice', 'explicitExpiryIso'],
      },
    },
  },
  required: ['supplierName', 'summaryEn', 'summaryHi', 'entries'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/parse-entry', async (req, res) => {
    try {
      const { text, existingItems, todayIso } = req.body ?? {};
      if (typeof text !== 'string' || text.trim().length === 0 || text.length > 600) {
        return res.status(400).json({ error: 'Please provide a valid voice or text note (1 to 600 characters).' });
      }

      const ai = createGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'Gemini API key is not configured on the server. Please check Settings > Secrets.',
        });
      }

      const itemListContext = Array.isArray(existingItems)
        ? existingItems
            .slice(0, 40)
            .map((it: { name?: string; localName?: string; quantity?: number; unit?: string }) =>
              `${String(it.name ?? '').slice(0, 50)} (${String(it.localName ?? '').slice(0, 30)}, qty: ${Number(it.quantity ?? 0)} ${String(it.unit ?? '')})`
            )
            .join('; ')
        : '';

      const safeToday = typeof todayIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(todayIso)
        ? todayIso
        : new Date().toISOString().slice(0, 10);

      const prompt = [
        `Today's date is ${safeToday}.`,
        itemListContext ? `Current shop inventory: ${itemListContext}` : 'Current shop inventory is empty.',
        `Shopkeeper message (Hindi, Hinglish, or English): "${text.trim()}"`,
        'Rules:',
        '1. Extract ONLY clean canonical product names (e.g. "10 packet maggie add karo" -> name: "Maggi 2-Minute Noodles", quantity: 10, unit: "pkts"). NEVER include command words like "add karo", "daal do", "packet", "stock me" inside the product name.',
        '2. If the user only said a bare number (e.g. "10") with no product name, return entries: [] and politely ask which item.',
        '3. "aaye/aaya/add karo/bought/restock" => action: "purchase". "bika/becha/sold/nikalo" => action: "sale".',
        '4. All prices must be realistic Indian Rupee (INR ₹) MRPs. Keep replies crisp and friendly.',
        'If an item matches an existing shop inventory item, reuse its exact name so quantities update cleanly.',
        'If the user explicitly states an expiry date (e.g., "expiry 20 January" or "15 March"), convert it to YYYY-MM-DD relative to today. Otherwise set explicitExpiryIso to "".',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are Dukaan Dost, an inventory and expiry assistant for Indian kirana, dairy, bakery, and medical stores. Parse Hindi, Hinglish, and English voice transcriptions accurately into structured JSON.',
          responseMimeType: 'application/json',
          responseSchema: entryResponseSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (error: unknown) {
      console.error('Error in /api/parse-entry:', error);
      const message = error instanceof Error ? error.message : 'Failed to parse voice note.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/parse-bill', async (req, res) => {
    try {
      const { imageBase64, mimeType, todayIso } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || imageBase64.length < 32 || imageBase64.length > 10_000_000) {
        return res.status(400).json({ error: 'Please upload a valid supplier bill image.' });
      }
      if (typeof mimeType !== 'string' || !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
        return res.status(400).json({ error: 'Unsupported image format. Please use JPG, PNG, or WebP.' });
      }

      const ai = createGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'Gemini API key is not configured on the server. Please check Settings > Secrets.',
        });
      }

      const safeToday = typeof todayIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(todayIso)
        ? todayIso
        : new Date().toISOString().slice(0, 10);

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: imageBase64,
              },
            },
            {
              text: `Today is ${safeToday}. Read this Indian wholesale/supplier grocery delivery bill or invoice photo. Extract every purchased item with its clean retail name, common Hindi/local alias, numeric quantity, unit (pkts, loaves, pcs, cups, bottles, boxes, kg), category (dairy, bakery, packaged, staples, beverages, medical), and unitPrice in Indian Rupees (₹ / INR; if missing estimate realistic Indian kirana MRP in ₹). Leave explicitExpiryIso as "" unless printed on the bill.`,
            },
          ],
        },
        config: {
          systemInstruction:
            'You are Dukaan Dost OCR engine for Indian neighborhood retail shops. Extract line items accurately from wholesale invoices and delivery slips into strict JSON.',
          responseMimeType: 'application/json',
          responseSchema: billResponseSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (error: unknown) {
      console.error('Error in /api/parse-bill:', error);
      const message = error instanceof Error ? error.message : 'Failed to read supplier bill photo.';
      return res.status(500).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App build not found.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Dukaan Dost server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
