import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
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
      description:
        'One of: purchase, sale, udhaar_credit, udhaar_payment, check_expiry, check_udhaar, check_stock, check, unknown',
    },
    replyEn: {
      type: Type.STRING,
      description: 'Short, warm, action-oriented reply in clear English (max 2 sentences).',
    },
    replyHi: {
      type: Type.STRING,
      description: 'Short, warm, action-oriented reply in natural Hinglish or Hindi (max 2 sentences).',
    },
    queryTarget: {
      type: Type.STRING,
      description: 'Optional customer or item name if intent is check_udhaar or check_stock.',
    },
    entries: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            description: 'One of: purchase, sale, udhaar_credit, udhaar_payment',
          },
          name: {
            type: Type.STRING,
            description:
              'Clean product name in English/common Indian retail format (e.g., "Amul Masti Dahi", "Maggi 2-Minute Noodles"), or customer name for Udhaar entries.',
          },
          localName: {
            type: Type.STRING,
            description: 'Common Hindi or local word, e.g., "dahi", "bread", "doodh", "paneer".',
          },
          quantity: {
            type: Type.NUMBER,
            description: 'Strictly the numeric quantity stated by the user (0 if not stated — NEVER invent quantities).',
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
            description:
              'Numeric MRP in INR ONLY if explicitly stated by user or present in existingItems context; otherwise 0 (NEVER fabricate prices).',
          },
          explicitExpiryIso: {
            type: Type.STRING,
            description:
              'Optional YYYY-MM-DD expiry date ONLY if the shopkeeper explicitly stated a date; otherwise "".',
          },
          customerName: {
            type: Type.STRING,
            description: 'Customer name if action is udhaar_credit or udhaar_payment, else "".',
          },
          amount: {
            type: Type.NUMBER,
            description: 'INR amount for udhaar_credit or udhaar_payment if stated, else 0.',
          },
        },
        required: [
          'action',
          'name',
          'localName',
          'quantity',
          'unit',
          'category',
          'unitPrice',
          'explicitExpiryIso',
          'customerName',
          'amount',
        ],
      },
    },
  },
  required: ['intent', 'replyEn', 'replyHi', 'queryTarget', 'entries'],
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

const advisorResponseSchema = {
  type: Type.OBJECT,
  properties: {
    answerEn: {
      type: Type.STRING,
      description: 'Clear, grounded English business answer citing ONLY numbers present in the shop snapshot (max 4 sentences).',
    },
    answerHi: {
      type: Type.STRING,
      description: 'Clear, friendly Hindi/Hinglish business answer citing ONLY numbers present in the shop snapshot (max 4 sentences).',
    },
    highlights: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 4 concise factual metrics pulled directly from the snapshot (in INR ₹).',
    },
    actionTips: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 3 concrete, actionable next steps for the shopkeeper today.',
    },
  },
  required: ['answerEn', 'answerHi', 'highlights', 'actionTips'],
};

const productScanResponseSchema = {
  type: Type.OBJECT,
  properties: {
    detected: {
      type: Type.BOOLEAN,
      description: 'True if a retail product, medicine strip, grocery pack, or barcode is visible.',
    },
    barcode: {
      type: Type.STRING,
      description: 'Exact printed EAN-13, EAN-8, UPC, or Code-128 barcode digits ONLY if clearly visible; otherwise "".',
    },
    name: {
      type: Type.STRING,
      description: 'Clean Indian retail product name (e.g. "Maggi 2-Minute Noodles", "Amul Masti Dahi"). Empty if unclear.',
    },
    localName: {
      type: Type.STRING,
      description: 'Common Hindi/local retail alias (e.g. "noodles", "dahi", "chai", "namak").',
    },
    category: {
      type: Type.STRING,
      description: 'One of: dairy, bakery, packaged, staples, beverages, medical',
    },
    unit: {
      type: Type.STRING,
      description: 'Packaging unit: pkts, bottles, boxes, loaves, cups, kg, strips, or pcs.',
    },
    unitPrice: {
      type: Type.NUMBER,
      description: 'Printed MRP in INR ONLY if clearly printed on the pack; otherwise 0 (NEVER guess or invent MRP).',
    },
    explicitExpiryIso: {
      type: Type.STRING,
      description: 'YYYY-MM-DD expiry / best-before date ONLY if printed on the pack; otherwise "".',
    },
    gstRate: {
      type: Type.NUMBER,
      description: 'Standard Indian GST slab for this category: 0, 5, 12, or 18.',
    },
    confidenceNoteEn: {
      type: Type.STRING,
      description: 'Brief 1-sentence note on what was read from the package or barcode.',
    },
    confidenceNoteHi: {
      type: Type.STRING,
      description: 'Brief 1-sentence Hindi/Hinglish note on what was read from the package or barcode.',
    },
  },
  required: [
    'detected',
    'barcode',
    'name',
    'localName',
    'category',
    'unit',
    'unitPrice',
    'explicitExpiryIso',
    'gstRate',
    'confidenceNoteEn',
    'confidenceNoteHi',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/parse-entry', async (req, res) => {
    try {
      const { text, existingItems, existingCustomers, todayIso } = req.body ?? {};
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
            .map((it: { name?: string; localName?: string; quantity?: number; unit?: string; unitPrice?: number; expiryDateIso?: string }) =>
              `${String(it.name ?? '').slice(0, 50)} (alias: ${String(it.localName ?? '').slice(0, 30)}, qty: ${Number(it.quantity ?? 0)} ${String(it.unit ?? '')}, MRP: ₹${Number(it.unitPrice ?? 0)}, exp: ${String(it.expiryDateIso ?? '').slice(0, 10)})`
            )
            .join('; ')
        : '';

      const customerListContext = Array.isArray(existingCustomers)
        ? existingCustomers
            .slice(0, 30)
            .map((c: { name?: string; udhaarBalance?: number; loyaltyPoints?: number }) =>
              `${String(c.name ?? '').slice(0, 50)} (Udhaar: ₹${Number(c.udhaarBalance ?? 0)}, Points: ${Number(c.loyaltyPoints ?? 0)})`
            )
            .join('; ')
        : '';

      const safeToday = typeof todayIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(todayIso)
        ? todayIso
        : new Date().toISOString().slice(0, 10);

      const prompt = [
        `Today's date is ${safeToday}.`,
        itemListContext ? `Current shop inventory: ${itemListContext}` : 'Current shop inventory is empty.',
        customerListContext ? `Current customers & Udhaar: ${customerListContext}` : 'No customers registered yet.',
        `Shopkeeper message (Hindi, Hinglish, or English): "${text.trim()}"`,
        'STRICT RULES:',
        '1. Extract ONLY clean canonical product names (e.g. "10 packet maggie add karo" -> name: "Maggi 2-Minute Noodles", quantity: 10, unit: "pkts"). NEVER include command words like "add karo", "daal do", "packet", "stock me" inside product name.',
        '2. NEVER invent stock quantities, prices, or transactions that the user did not state. If price was not mentioned and not in existingItems, return unitPrice: 0. If no quantity was mentioned for a stock action, return entries: [] and ask for clarification.',
        '3. "aaye/aaya/add karo/bought/restock" => intent & action: "purchase". "bika/becha/sold/nikalo" => intent & action: "sale".',
        '4. "udhaar likh do / khata me daal do / credit" => intent & action: "udhaar_credit" (fill customerName and amount). "udhaar chukaya / jama kiya / paid back" => intent & action: "udhaar_payment".',
        '5. If asking about expiring items ("expire", "expiry", "kharab hone wala") => intent: "check_expiry", entries: [].',
        '6. If asking about customer balance ("udhaar kitna", "baaki kitna", "balance") => intent: "check_udhaar", queryTarget: customer name, entries: [].',
        '7. If asking how much stock is left ("kitna bacha", "stock check") => intent: "check_stock", queryTarget: item name, entries: [].',
        '8. Reuse exact names from existingItems or existingCustomers whenever a match exists.',
        '9. Only set explicitExpiryIso if the user explicitly gave a date, otherwise "".',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are Dukaan Dost, a strict, non-hallucinating retail assistant for all types of Indian stores and shops (general retail, grocery, pharmacy/medical, electronics, clothing, hardware, cosmetics, bakery, and more). Parse Hindi, Hinglish, and English voice commands into accurate structured JSON without ever inventing quantities or prices.',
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
              text: `Today is ${safeToday}. Read this Indian wholesale/supplier grocery delivery bill or invoice photo. Extract every purchased item printed on the bill with its clean retail name, common Hindi/local alias, numeric quantity, unit (pkts, loaves, pcs, cups, bottles, boxes, kg), category (dairy, bakery, packaged, staples, beverages, medical), and printed unitPrice in Indian Rupees (₹ / INR; if not printed return 0 — do not fabricate). Leave explicitExpiryIso as "" unless printed on the bill.`,
            },
          ],
        },
        config: {
          systemInstruction:
            'You are Dukaan Dost OCR engine for Indian neighborhood retail shops. Extract line items accurately from wholesale invoices and delivery slips into strict JSON without inventing entries.',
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

  app.post('/api/scan-product', async (req, res) => {
    try {
      const { imageBase64, mimeType, existingItems, todayIso } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || imageBase64.length < 32 || imageBase64.length > 10_000_000) {
        return res.status(400).json({ error: 'Please capture or upload a valid product or barcode photo.' });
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

      const safeToday =
        typeof todayIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(todayIso)
          ? todayIso
          : new Date().toISOString().slice(0, 10);

      const catalogContext = Array.isArray(existingItems)
        ? existingItems
            .slice(0, 40)
            .map(
              (it: { name?: string; barcode?: string; unit?: string; unitPrice?: number }) =>
                `${String(it.name ?? '').slice(0, 50)}${it.barcode ? ` [EAN:${String(it.barcode).slice(0, 24)}]` : ''} (${String(it.unit ?? 'pkts')}, ₹${Number(it.unitPrice ?? 0)})`
            )
            .join('; ')
        : '';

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
              text: [
                `Today is ${safeToday}.`,
                catalogContext ? `Existing shop catalog: ${catalogContext}` : 'Shop catalog is empty.',
                'Inspect this photo of a retail product pack, bottle, medicine strip, or printed barcode.',
                'STRICT RULES:',
                '1. If a barcode number is printed/visible, extract the exact digits in "barcode"; otherwise "".',
                '2. Identify the exact brand + product name (reuse the exact name from Existing shop catalog if it matches).',
                '3. Extract "unitPrice" (MRP in ₹) ONLY if clearly printed on the pack; otherwise return 0 (never fabricate).',
                '4. Extract "explicitExpiryIso" (YYYY-MM-DD) ONLY if an EXP / Best Before / Use By date is visibly printed; otherwise "".',
                '5. Choose the closest category (dairy, bakery, packaged, staples, beverages, medical) and Indian GST slab (0, 5, 12, or 18).',
              ].join('\n'),
            },
          ],
        },
        config: {
          systemInstruction:
            'You are Dukaan Dost visual product and barcode scanner for all types of Indian stores and retail shops. Read visible product packaging and barcodes accurately into strict JSON without fabricating unprinted prices or dates.',
          responseMimeType: 'application/json',
          responseSchema: productScanResponseSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (error: unknown) {
      console.error('Error in /api/scan-product:', error);
      const message = error instanceof Error ? error.message : 'Failed to scan product image.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai-advisor', async (req, res) => {
    try {
      const { question, shopSnapshot } = req.body ?? {};
      if (typeof question !== 'string' || question.trim().length === 0 || question.length > 500) {
        return res.status(400).json({ error: 'Please ask a valid business question (1 to 500 characters).' });
      }
      if (!shopSnapshot || typeof shopSnapshot !== 'object') {
        return res.status(400).json({ error: 'Missing shop performance snapshot.' });
      }

      const ai = createGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'Gemini API key is not configured on the server. Please check Settings > Secrets.',
        });
      }

      // Cap snapshot payload size strictly for safety
      const safeSnapshotStr = JSON.stringify(shopSnapshot).slice(0, 12_000);

      const prompt = [
        'REAL SHOP DATA SNAPSHOT (use ONLY these numbers; never invent stock, prices, or transactions):',
        safeSnapshotStr,
        '',
        `SHOPKEEPER QUESTION: "${question.trim()}"`,
        '',
        'Instructions:',
        '- Answer directly and practically in both English (answerEn) and natural Hindi/Hinglish (answerHi).',
        '- Cite exact ₹ INR figures, product names, or customer Udhaar balances from the snapshot above.',
        '- If the requested data is not in the snapshot, explicitly state that no record exists rather than guessing.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are Dukaan Dost AI Business Advisor for Indian retail shopkeepers. Ground every number strictly in the provided shop snapshot. Never fabricate inventory quantities, prices, or sales.',
          responseMimeType: 'application/json',
          responseSchema: advisorResponseSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (error: unknown) {
      console.error('Error in /api/ai-advisor:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate advisor insight.';
      return res.status(500).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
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
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Dukaan Dost server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
