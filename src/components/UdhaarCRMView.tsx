import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Award,
  Gift,
  MessageCircle,
  Phone,
  Plus,
  Search,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { CustomerRecord } from '../types/shop';
import { buildWhatsAppUrl } from '../lib/analytics';
import { AnimatedCounter, MagneticButton, TiltCard } from './MotionPrimitives';

export const UdhaarCRMView: React.FC = () => {
  const {
    customers,
    udhaarEntries,
    invoices,
    language,
    profile,
    addCustomer,
    recordUdhaarEntry,
    redeemLoyaltyPoints,
  } = useShop();

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(customers[0]?.id || '');
  const [showAddModal, setShowAddModal] = useState(false);
  const [ledgerModal, setLedgerModal] = useState<{ customer: CustomerRecord; type: 'credit' | 'payment' } | null>(null);

  // Add customer form
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newOpening, setNewOpening] = useState('0');
  const [newNotes, setNewNotes] = useState('');

  // Ledger form
  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)
    );
  }, [customers, search]);

  const activeCustomer = useMemo(
    () => customers.find((c) => c.id === selectedId) || filteredCustomers[0] || null,
    [customers, selectedId, filteredCustomers]
  );

  const totalReceivable = useMemo(
    () => customers.reduce((s, c) => s + Math.max(0, c.udhaarBalance), 0),
    [customers]
  );
  const totalLoyalty = useMemo(
    () => customers.reduce((s, c) => s + c.loyaltyPoints, 0),
    [customers]
  );

  const customerHistory = useMemo(() => {
    if (!activeCustomer) return [];
    return udhaarEntries.filter((u) => u.customerId === activeCustomer.id);
  }, [udhaarEntries, activeCustomer]);

  const customerInvoices = useMemo(() => {
    if (!activeCustomer) return [];
    return invoices.filter((inv) => inv.customerId === activeCustomer.id);
  }, [invoices, activeCustomer]);

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await addCustomer({
      name: newName,
      phone: newPhone,
      openingUdhaar: Number(newOpening) || 0,
      notes: newNotes,
    });
    setSelectedId(created.id);
    setNewName('');
    setNewPhone('');
    setNewOpening('0');
    setNewNotes('');
    setShowAddModal(false);
  };

  const handleSaveLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ledgerModal) return;
    const amt = Number(amountInput);
    if (!amt || amt <= 0) return;
    await recordUdhaarEntry({
      customerId: ledgerModal.customer.id,
      type: ledgerModal.type,
      amount: amt,
      note: noteInput.trim() || (ledgerModal.type === 'credit' ? 'Counter Udhaar' : 'Cash / UPI Received'),
    });
    setAmountInput('');
    setNoteInput('');
    setLedgerModal(null);
  };

  const buildReminderUrl = (c: CustomerRecord) => {
    const shopName = profile?.shopName || 'Dukaan Dost Kirana Store';
    const msg =
      language === 'hi'
        ? `नमस्ते ${c.name} जी 🙏\n${shopName} से विनम्र निवेदन है कि आपका बकाया उधार ₹${c.udhaarBalance.toLocaleString('en-IN')} है। कृपया सुविधा अनुसार UPI या कैश से भुगतान करें।\nआपके लॉयल्टी पॉइंट्स: ${c.loyaltyPoints} pts।\nधन्यवाद!`
        : `Namaste ${c.name} ji 🙏\nFriendly payment reminder from ${shopName}: your current Udhaar balance is ₹${c.udhaarBalance.toLocaleString('en-IN')}. Please settle via UPI or cash at your convenience.\nYour Loyalty Balance: ${c.loyaltyPoints} pts. Thank you!`;
    return buildWhatsAppUrl(c.phone, msg);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
            {language === 'hi' ? 'उधार खाता और ग्राहक CRM' : 'Udhaar Ledger & Customer CRM'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-[#8E98A4]">
            {language === 'hi'
              ? 'ग्राहकों का उधार, WhatsApp पेमेंट रिमाइंडर, खरीद इतिहास और लॉयल्टी रिवॉर्ड्स एक जगह संभालें।'
              : 'Manage customer credit balances, 1-tap WhatsApp reminders, purchase history, and loyalty rewards.'}
          </p>
        </div>
        <MagneticButton
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0097B2] px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-[#0097B2]/25 hover:bg-[#00829A] cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          <span>{language === 'hi' ? 'नया ग्राहक जोड़ें' : 'Add Customer'}</span>
        </MagneticButton>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <TiltCard className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E98A4]">
            <span>{language === 'hi' ? 'कुल बकाया उधार' : 'Total Receivable Udhaar'}</span>
            <Wallet className="h-4 w-4 text-[#F04452]" />
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-white">
            <AnimatedCounter value={totalReceivable} prefix="₹" />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#7E8792]">
            {customers.filter((c) => c.udhaarBalance > 0).length} {language === 'hi' ? 'ग्राहकों पर बकाया' : 'accounts with pending dues'}
          </p>
        </TiltCard>

        <TiltCard className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E98A4]">
            <span>{language === 'hi' ? 'पंजीकृत ग्राहक' : 'Active CRM Customers'}</span>
            <Users className="h-4 w-4 text-[#0097B2]" />
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-white">
            <AnimatedCounter value={customers.length} />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#7E8792]">
            {language === 'hi' ? 'नियमित मोहल्ला खरीदार' : 'Neighborhood regulars tracked'}
          </p>
        </TiltCard>

        <TiltCard className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E98A4]">
            <span>{language === 'hi' ? 'कुल लॉयल्टी पॉइंट्स' : 'Loyalty Points Issued'}</span>
            <Award className="h-4 w-4 text-[#C8EA60]" />
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-white">
            <AnimatedCounter value={totalLoyalty} suffix=" pts" />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#7E8792]">
            2 pts = ₹1 {language === 'hi' ? 'छूट मूल्य' : 'redeemable value'}
          </p>
        </TiltCard>
      </div>

      {/* Main Split: Customer List & Detail Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={language === 'hi' ? 'नाम या फोन नंबर खोजें…' : 'Search customer name or phone…'}
              className="w-full rounded-xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] pl-10 pr-4 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0097B2]"
            />
          </div>

          <div className="space-y-2">
            {filteredCustomers.map((c) => {
              const isSelected = activeCustomer?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#0097B2] bg-[#0097B2]/8 dark:bg-[#0097B2]/12'
                      : 'border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] hover:border-[#0097B2]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{c.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-[#8E98A4]">
                        {c.phone || 'No phone'} · {c.loyaltyPoints} pts
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          c.udhaarBalance > 0 ? 'text-[#F04452]' : 'text-[#1DD3B0]'
                        }`}
                      >
                        {c.udhaarBalance > 0 ? `₹${c.udhaarBalance.toLocaleString('en-IN')}` : 'Settled'}
                      </p>
                      <p className="text-[10px] text-slate-400">{c.visitCount} visits</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Customer Ledger & Loyalty */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5 space-y-5">
          {activeCustomer ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-[#22272E] pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">{activeCustomer.name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-[#8E98A4]">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" />
                      {activeCustomer.phone || 'Not added'}
                    </span>
                    <span>Lifetime Spend: ₹{activeCustomer.totalSpent.toLocaleString('en-IN')}</span>
                  </div>
                  {activeCustomer.notes && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-[#7E8792]">{activeCustomer.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setLedgerModal({ customer: activeCustomer, type: 'credit' })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F04452]/15 border border-[#F04452]/30 px-3 py-2 text-xs font-semibold text-[#F04452] hover:bg-[#F04452]/25 cursor-pointer"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    <span>{language === 'hi' ? 'उधार दें' : 'Give Udhaar'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerModal({ customer: activeCustomer, type: 'payment' })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1DD3B0]/15 border border-[#1DD3B0]/30 px-3 py-2 text-xs font-semibold text-[#0B8770] dark:text-[#1DD3B0] hover:bg-[#1DD3B0]/25 cursor-pointer"
                  >
                    <ArrowDownLeft className="h-3.5 w-3.5" />
                    <span>{language === 'hi' ? 'भुगतान लें' : 'Record Payment'}</span>
                  </button>
                  {activeCustomer.udhaarBalance > 0 && (
                    <a
                      href={buildReminderUrl(activeCustomer)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0097B2] px-3 py-2 text-xs font-semibold text-white hover:bg-[#00829A]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp Reminder</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Loyalty Reward Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#C8EA60]/25 bg-[#C8EA60]/8 p-3.5">
                <div className="flex items-center gap-2.5">
                  <Gift className="h-5 w-5 text-[#7CA014] dark:text-[#C8EA60]" />
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {activeCustomer.loyaltyPoints} Loyalty Points (Worth ₹{Math.floor(activeCustomer.loyaltyPoints * 0.5)})
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#8E98A4]">
                      Earns 1 pt per ₹50 billed on POS · Redeemable in multiples of 50 pts
                    </p>
                  </div>
                </div>
                {activeCustomer.loyaltyPoints >= 50 && (
                  <button
                    type="button"
                    onClick={() => redeemLoyaltyPoints(activeCustomer.id, 50)}
                    className="rounded-lg bg-[#C8EA60] px-3 py-1.5 text-xs font-bold text-[#0D0F10] hover:opacity-90 cursor-pointer shrink-0"
                  >
                    Redeem 50 pts (₹25 off)
                  </button>
                )}
              </div>

              {/* Udhaar & Purchase History */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8E98A4] mb-2.5">
                  {language === 'hi' ? 'उधार और भुगतान इतिहास' : 'Udhaar & Payment Timeline'}
                </h3>
                {customerHistory.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#7E8792] py-4">
                    No Udhaar transactions yet for this customer.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {customerHistory.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-[#22272E] bg-slate-50/70 dark:bg-[#111417] px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">{entry.note}</p>
                          <p className="text-[10px] text-slate-500 dark:text-[#7E8792]">{entry.dateIso}</p>
                        </div>
                        <span
                          className={`font-bold tabular-nums ${
                            entry.type === 'credit' ? 'text-[#F04452]' : 'text-[#1DD3B0]'
                          }`}
                        >
                          {entry.type === 'credit' ? '+' : '-'}₹{entry.amount.toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {customerInvoices.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8E98A4] mb-2">
                    Recent POS Bills ({customerInvoices.length})
                  </h3>
                  <div className="space-y-1.5">
                    {customerInvoices.slice(0, 4).map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-[#111417] px-3 py-2 text-xs"
                      >
                        <span className="font-mono text-slate-700 dark:text-[#D5DBE3]">
                          {inv.invoiceNumber} · {inv.items.length} item(s)
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">₹{inv.grandTotal}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="py-12 text-center text-xs text-slate-500">Select or add a customer to view their Udhaar khata.</div>
          )}
        </div>
      </div>

      {/* Add Customer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAddCustomer}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {language === 'hi' ? 'नया ग्राहक खाता बनाएं' : 'Add Customer Account'}
              </h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-[#9AA3AE] mb-1">Full Name *</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Rajesh Patel"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2.5 text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-[#9AA3AE] mb-1">WhatsApp Phone</label>
                  <input
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2.5 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-[#9AA3AE] mb-1">Opening Udhaar (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={newOpening}
                    onChange={(e) => setNewOpening(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2.5 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-[#9AA3AE] mb-1">Notes</label>
                <input
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Regular milk buyer / flat no."
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2.5 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0097B2] py-2.5 text-xs font-bold text-white hover:bg-[#00829A] cursor-pointer"
            >
              <Plus className="inline h-3.5 w-3.5 mr-1" />
              Save Customer
            </button>
          </form>
        </div>
      )}

      {/* Record Udhaar / Payment Modal */}
      {ledgerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveLedger}
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {ledgerModal.type === 'credit'
                  ? `Give Udhaar to ${ledgerModal.customer.name}`
                  : `Record Payment from ${ledgerModal.customer.name}`}
              </h3>
              <button type="button" onClick={() => setLedgerModal(null)} className="text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-[#9AA3AE] mb-1">Amount (₹) *</label>
                <input
                  required
                  type="number"
                  min="1"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="e.g. 250"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2.5 text-sm font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-[#9AA3AE] mb-1">Note</label>
                <input
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={ledgerModal.type === 'credit' ? 'Groceries on credit' : 'Paid via UPI / Cash'}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2.5 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className={`w-full rounded-xl py-2.5 text-xs font-bold text-white cursor-pointer ${
                ledgerModal.type === 'credit' ? 'bg-[#F04452]' : 'bg-[#0097B2]'
              }`}
            >
              Confirm ₹{amountInput || 0}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
