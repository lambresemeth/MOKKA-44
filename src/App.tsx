import React, { useState, useEffect } from 'react';
import { Sun, Moon, PlusCircle, TrendingUp, TrendingDown, Wallet, CreditCard, Truck, Users, Receipt, MoreHorizontal, Trash2, Calendar, ChevronLeft, ChevronRight, BarChart3 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from './lib/utils';
import { Transaction, TransactionCategory, TransactionType, BalanceResponse } from './types';

const CATEGORIES: { id: TransactionCategory; label: string; icon: React.ReactNode; color: string; type: TransactionType }[] = [
  { id: 'cash', label: 'Efectivo', icon: <Wallet className="w-4 h-4" />, color: '#10b981', type: 'income' },
  { id: 'virtual_wallet', label: 'Billetera Virtual', icon: <CreditCard className="w-4 h-4" />, color: '#059669', type: 'income' },
  { id: 'supplier', label: 'Proveedores', icon: <Truck className="w-4 h-4" />, color: '#ef4444', type: 'expense' },
  { id: 'employee', label: 'Empleados', icon: <Users className="w-4 h-4" />, color: '#dc2626', type: 'expense' },
  { id: 'tax', label: 'Impuestos', icon: <Receipt className="w-4 h-4" />, color: '#b91c1c', type: 'expense' },
  { id: 'extra', label: 'Gastos Extras', icon: <MoreHorizontal className="w-4 h-4" />, color: '#7f1d1d', type: 'expense' },
];

type Period = '1d' | '7d' | '30d' | '1y' | 'month';

const Custom3DBar = (props: any) => {
  const { fill, x, y, width, height } = props;
  if (height === 0) return null;

  return (
    <g>
      {/* Front Face */}
      <rect x={x} y={y} width={width} height={height} fill={fill} />
      {/* Top Face (3D effect) */}
      <path
        d={`M ${x},${y} L ${x + 4},${y - 4} L ${x + width + 4},${y - 4} L ${x + width},${y} Z`}
        fill={fill}
        filter="brightness(1.2)"
      />
      {/* Right Face (3D effect) */}
      <path
        d={`M ${x + width},${y} L ${x + width + 4},${y - 4} L ${x + width + 4},${y + height - 4} L ${x + width},${y + height} Z`}
        fill={fill}
        filter="brightness(0.8)"
      />
    </g>
  );
};

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [balance, setBalance] = useState<BalanceResponse | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [period, setPeriod] = useState<Period>('month');
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') === 'dark' || 
        (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    return false;
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  // Form state
  const [formData, setFormData] = useState({
    date: format(new Date(), 'yyyy-MM-dd'),
    category: 'cash' as TransactionCategory,
    amount: '',
    description: ''
  });

  const fetchTransactions = async () => {
    try {
      setIsLoading(true);
      const month = currentDate.getMonth() + 1;
      const year = currentDate.getFullYear();
      
      let queryParams = "";
      if (period === 'month') {
        queryParams = `month=${month}&year=${year}`;
      } else {
        queryParams = `period=${period}`;
      }

      const [transRes, balRes] = await Promise.all([
        fetch(`/api/transactions?${queryParams}`),
        fetch(`/api/balance?${queryParams}`)
      ]);
      
      const transData = await transRes.json();
      const balData = await balRes.json();
      
      setTransactions(transData);
      setBalance(balData);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [currentDate, period]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const categoryInfo = CATEGORIES.find(c => c.id === formData.category);
    if (!categoryInfo) return;

    let finalDescription = formData.description;
    if (formData.category === 'virtual_wallet' && (formData as any).walletName) {
      finalDescription = `${(formData as any).walletName}: ${formData.description}`;
    }

    try {
      const response = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          description: finalDescription,
          type: categoryInfo.type,
          amount: parseFloat(formData.amount)
        })
      });

      if (response.ok) {
        setShowForm(false);
        setFormData({
          date: format(new Date(), 'yyyy-MM-dd'),
          category: 'cash',
          amount: '',
          description: ''
        });
        fetchTransactions();
      }
    } catch (error) {
      console.error("Error saving transaction:", error);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const response = await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
      if (response.ok) {
        fetchTransactions();
      }
    } catch (error) {
      console.error("Error deleting transaction:", error);
    }
  };

  const totalIncome = balance?.totals.find(t => t.type === 'income')?.total || 0;
  const totalExpense = balance?.totals.find(t => t.type === 'expense')?.total || 0;
  const netBalance = totalIncome - totalExpense;

  const pieData = balance?.summary.map(s => {
    const cat = CATEGORIES.find(c => c.id === s.category);
    return {
      name: cat?.label || s.category,
      value: s.total,
      color: cat?.color || '#ccc'
    };
  }) || [];

  const changeMonth = (offset: number) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + offset);
    setCurrentDate(newDate);
    setPeriod('month');
  };

  const periods: { id: Period; label: string }[] = [
    { id: '1d', label: 'Hoy' },
    { id: '7d', label: '7 Días' },
    { id: '30d', label: '30 Días' },
    { id: '1y', label: '1 Año' },
    { id: 'month', label: 'Mes' },
  ];

  const currentCategoryInfo = CATEGORIES.find(c => c.id === formData.category);

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors duration-300 pb-20">
      {/* Header */}
      <header className="bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-red-500/20">
              <span className="font-black text-xl">M</span>
            </div>
            <h1 className="font-black text-xl tracking-tighter uppercase italic">MOKKA 44</h1>
          </div>
          
          <div className="flex items-center gap-3">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-500 transition-all"
            >
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            
            <div className="flex items-center bg-zinc-100 dark:bg-zinc-900 rounded-xl p-1">
              {periods.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPeriod(p.id)}
                  className={cn(
                    "px-3 py-1.5 text-[10px] uppercase font-bold rounded-lg transition-all",
                    period === p.id 
                      ? "bg-white dark:bg-zinc-800 text-red-600 dark:text-red-500 shadow-sm" 
                      : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {period === 'month' && (
              <div className="flex items-center bg-zinc-100 dark:bg-zinc-900 rounded-xl p-1">
                <button 
                  onClick={() => changeMonth(-1)}
                  className="p-1.5 hover:bg-white dark:hover:bg-zinc-800 rounded-lg transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3 text-xs font-bold min-w-[100px] text-center uppercase tracking-widest">
                  {format(currentDate, 'MMM yy', { locale: es })}
                </span>
                <button 
                  onClick={() => changeMonth(1)}
                  className="p-1.5 hover:bg-white dark:hover:bg-zinc-800 rounded-lg transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-10">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 [perspective:1000px]">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ rotateX: 5, rotateY: -5, translateZ: 10, scale: 1.02 }}
            className="bg-white dark:bg-zinc-900 p-8 rounded-3xl border border-zinc-100 dark:border-zinc-800 shadow-xl shadow-zinc-200/50 dark:shadow-none [transform-style:preserve-3d] transition-all"
          >
            <div className="flex items-center gap-4 mb-6 [transform:translateZ(20px)]">
              <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-500 rounded-2xl flex items-center justify-center">
                <TrendingUp className="w-6 h-6" />
              </div>
              <span className="text-zinc-400 dark:text-zinc-500 text-xs font-black uppercase tracking-widest">Ingresos</span>
            </div>
            <div className="text-3xl font-black text-emerald-600 dark:text-emerald-500 [transform:translateZ(30px)]">
              ${totalIncome.toLocaleString('es-AR')}
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            whileHover={{ rotateX: 5, rotateY: 5, translateZ: 10, scale: 1.02 }}
            className="bg-white dark:bg-zinc-900 p-8 rounded-3xl border border-zinc-100 dark:border-zinc-800 shadow-xl shadow-zinc-200/50 dark:shadow-none [transform-style:preserve-3d] transition-all"
          >
            <div className="flex items-center gap-4 mb-6 [transform:translateZ(20px)]">
              <div className="w-12 h-12 bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-500 rounded-2xl flex items-center justify-center">
                <TrendingDown className="w-6 h-6" />
              </div>
              <span className="text-zinc-400 dark:text-zinc-500 text-xs font-black uppercase tracking-widest">Egresos</span>
            </div>
            <div className="text-3xl font-black text-red-600 dark:text-red-500 [transform:translateZ(30px)]">
              ${totalExpense.toLocaleString('es-AR')}
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            whileHover={{ rotateX: -5, translateZ: 20, scale: 1.05 }}
            className="bg-white dark:bg-zinc-900 p-8 rounded-3xl border border-zinc-100 dark:border-zinc-800 shadow-xl shadow-zinc-200/50 dark:shadow-none [transform-style:preserve-3d] transition-all"
          >
            <div className="flex items-center gap-4 mb-6 [transform:translateZ(20px)]">
              <div className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center",
                netBalance >= 0 ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-500" : "bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-500"
              )}>
                <BarChart3 className="w-6 h-6" />
              </div>
              <span className="text-zinc-400 dark:text-zinc-500 text-xs font-black uppercase tracking-widest">Balance Neto</span>
            </div>
            <div className={cn(
              "text-3xl font-black [transform:translateZ(40px)]",
              netBalance >= 0 ? "text-emerald-600 dark:text-emerald-500" : "text-red-600 dark:text-red-500"
            )}>
              ${netBalance.toLocaleString('es-AR')}
            </div>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          {/* Main Content: Transactions */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <h2 className="text-2xl font-black uppercase tracking-tighter italic">Movimientos</h2>
                <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-bold uppercase tracking-widest">
                  {period === 'month' 
                    ? `${format(currentDate, 'MMMM yyyy', { locale: es })}`
                    : `${periods.find(p => p.id === period)?.label}`}
                </p>
              </div>
              <button 
                onClick={() => setShowForm(true)}
                className="bg-red-600 text-white px-6 py-3 rounded-2xl font-black uppercase text-xs tracking-widest flex items-center gap-2 hover:bg-red-700 transition-all shadow-lg shadow-red-500/20 active:scale-95"
              >
                <PlusCircle className="w-4 h-4" />
                Nuevo
              </button>
            </div>

            <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-100 dark:border-zinc-800 overflow-hidden shadow-xl shadow-zinc-200/50 dark:shadow-none">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-100 dark:border-zinc-800">
                      <th className="px-6 py-5 text-[10px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest">Fecha</th>
                      <th className="px-6 py-5 text-[10px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest">Categoría</th>
                      <th className="px-6 py-5 text-[10px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest">Descripción</th>
                      <th className="px-6 py-5 text-[10px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest text-right">Monto</th>
                      <th className="px-6 py-5 text-[10px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-50 dark:divide-zinc-800">
                    {isLoading ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center">
                          <div className="flex items-center justify-center gap-2 text-zinc-400">
                            <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                            Cargando...
                          </div>
                        </td>
                      </tr>
                    ) : transactions.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-zinc-400 italic text-sm">
                          No hay movimientos registrados.
                        </td>
                      </tr>
                    ) : (
                      transactions.map((t) => {
                        const cat = CATEGORIES.find(c => c.id === t.category);
                        return (
                          <motion.tr 
                            layout
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            key={t.id} 
                            className="hover:bg-zinc-50 dark:hover:bg-zinc-800/30 transition-colors group"
                          >
                            <td className="px-6 py-5 text-sm font-medium text-zinc-500">
                              {format(parseISO(t.date), 'dd/MM/yy')}
                            </td>
                            <td className="px-6 py-5">
                              <div className="flex items-center gap-3">
                                <div className={cn(
                                  "w-9 h-9 rounded-xl flex items-center justify-center",
                                  t.type === 'income' ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-500" : "bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-500"
                                )}>
                                  {cat?.icon}
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-sm font-bold text-zinc-800 dark:text-zinc-200">{cat?.label}</span>
                                  {t.category === 'virtual_wallet' && t.description && (
                                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-500 uppercase">{t.description.split(':')[0]}</span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-5 text-sm text-zinc-400 dark:text-zinc-500 max-w-[180px] truncate">
                              {t.category === 'virtual_wallet' ? (t.description?.includes(':') ? t.description.split(':').slice(1).join(':') : t.description) : (t.description || '-')}
                            </td>
                            <td className={cn(
                              "px-6 py-5 text-sm font-black text-right",
                              t.type === 'income' ? "text-emerald-600 dark:text-emerald-500" : "text-red-600 dark:text-red-500"
                            )}>
                              {t.type === 'income' ? '+' : '-'}${t.amount.toLocaleString('es-AR')}
                            </td>
                            <td className="px-6 py-5 text-right">
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDelete(t.id);
                                }}
                                className="p-2 text-zinc-300 dark:text-zinc-700 hover:text-red-600 dark:hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </motion.tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Sidebar: Charts & Distribution */}
          <div className="space-y-8">
            <h2 className="text-2xl font-black uppercase tracking-tighter italic">Análisis</h2>
            
            <div className="bg-white dark:bg-zinc-900 p-8 rounded-3xl border border-zinc-100 dark:border-zinc-800 shadow-xl shadow-zinc-200/50 dark:shadow-none">
              <h3 className="text-[10px] font-black text-zinc-400 dark:text-zinc-500 mb-8 uppercase tracking-widest">Distribución</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={65}
                      outerRadius={85}
                      paddingAngle={8}
                      dataKey="value"
                      stroke="none"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value: number) => `$${value.toLocaleString('es-AR')}`}
                      contentStyle={{ 
                        backgroundColor: darkMode ? '#18181b' : '#ffffff',
                        borderRadius: '16px', 
                        border: 'none', 
                        boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                        color: darkMode ? '#ffffff' : '#000000'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-6 space-y-3">
                {pieData.length === 0 ? (
                  <p className="text-center text-[10px] text-zinc-400 font-bold uppercase tracking-widest">Sin datos</p>
                ) : pieData.map((item, i) => (
                  <div key={i} className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest">
                    <div className="flex items-center gap-3">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="text-zinc-500 dark:text-zinc-400">{item.name}</span>
                    </div>
                    <span className="text-zinc-900 dark:text-zinc-100">${item.value.toLocaleString('es-AR')}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 p-8 rounded-3xl border border-zinc-100 dark:border-zinc-800 shadow-xl shadow-zinc-200/50 dark:shadow-none overflow-hidden relative group">
              <h3 className="text-[10px] font-black text-zinc-400 dark:text-zinc-500 mb-8 uppercase tracking-widest">Estado de Salud</h3>
              <div className="flex flex-col items-center justify-center py-4 [perspective:1200px]">
                <motion.div 
                  initial={{ rotateX: 25, rotateY: -10 }}
                  whileHover={{ rotateX: 10, rotateY: 0, scale: 1.05 }}
                  className="relative w-48 h-48 [transform-style:preserve-3d] transition-all duration-700 cursor-pointer"
                >
                  {/* 3D Base Shadow */}
                  <div className="absolute inset-0 rounded-full bg-black/10 dark:bg-black/40 blur-xl translate-y-8 [transform:translateZ(-50px)]" />
                  
                  {/* 3D Base Ring */}
                  <div className="absolute inset-0 rounded-full bg-gradient-to-b from-zinc-100 to-zinc-300 dark:from-zinc-800 dark:to-zinc-950 shadow-[0_15px_35px_rgba(0,0,0,0.2)] border-b-8 border-zinc-400 dark:border-zinc-900" />
                  
                  {/* Inner Dial Face */}
                  <div className="absolute inset-[8%] rounded-full bg-zinc-50 dark:bg-zinc-900 shadow-[inset_0_2px_10px_rgba(0,0,0,0.1)] flex items-center justify-center [transform:translateZ(10px)]">
                    <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        fill="none"
                        stroke="rgba(0,0,0,0.05)"
                        strokeWidth="10"
                      />
                      <motion.circle
                        cx="50"
                        cy="50"
                        r="40"
                        fill="none"
                        stroke={netBalance >= 0 ? "url(#green3D)" : "url(#red3D)"}
                        strokeWidth="10"
                        strokeLinecap="round"
                        initial={{ strokeDashoffset: 251.2 }}
                        animate={{ 
                          strokeDashoffset: 251.2 - (Math.min(Math.abs(netBalance) / (totalIncome || 1), 1) * 251.2) 
                        }}
                        transition={{ duration: 2, ease: "backOut" }}
                        strokeDasharray="251.2"
                      />
                      <defs>
                        <linearGradient id="green3D" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#10b981" />
                          <stop offset="100%" stopColor="#064e3b" />
                        </linearGradient>
                        <linearGradient id="red3D" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#ef4444" />
                          <stop offset="100%" stopColor="#7f1d1d" />
                        </linearGradient>
                      </defs>
                    </svg>
                  </div>

                  <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-white/10 to-transparent pointer-events-none [transform:translateZ(40px)] opacity-40" />

                  {/* Center Floating Hub */}
                  <div className="absolute inset-[25%] rounded-full bg-white dark:bg-zinc-800 shadow-[0_15px_30px_rgba(0,0,0,0.15),inset_0_-2px_5px_rgba(0,0,0,0.05)] border border-zinc-100 dark:border-zinc-700 flex flex-col items-center justify-center text-center [transform:translateZ(50px)]">
                    <motion.div
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className={cn(
                        "text-3xl font-black drop-shadow-md",
                        netBalance >= 0 ? "text-emerald-600 dark:text-emerald-500" : "text-red-600 dark:text-red-500"
                      )}
                    >
                      {totalIncome > 0 ? Math.round((netBalance / totalIncome) * 100) : 0}%
                    </motion.div>
                    <div className="text-[8px] font-black text-zinc-400 uppercase tracking-widest">Margen</div>
                  </div>
                </motion.div>
                
                <div className="mt-12 text-center">
                  <motion.div 
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                    className={cn(
                      "inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl border-2",
                      netBalance >= 0 
                        ? "bg-emerald-600 text-white border-emerald-400 shadow-emerald-500/20" 
                        : "bg-red-600 text-white border-red-400 shadow-red-500/20"
                    )}
                  >
                    {netBalance >= 0 ? "Estado Positivo" : "Estado Negativo"}
                  </motion.div>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 p-8 rounded-3xl border border-zinc-100 dark:border-zinc-800 shadow-xl shadow-zinc-200/50 dark:shadow-none">
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[
                    { name: 'Ingresos', value: totalIncome, fill: '#10b981' },
                    { name: 'Egresos', value: totalExpense, fill: '#ef4444' }
                  ]}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={darkMode ? "#27272a" : "#f1f5f9"} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#a1a1aa', fontWeight: 900 }} />
                    <YAxis hide />
                    <Tooltip 
                      cursor={{ fill: darkMode ? '#27272a' : '#f8fafc' }}
                      formatter={(value: number) => `$${value.toLocaleString('es-AR')}`}
                      contentStyle={{ 
                        backgroundColor: darkMode ? '#18181b' : '#ffffff',
                        borderRadius: '16px', 
                        border: 'none', 
                        boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                        color: darkMode ? '#ffffff' : '#000000'
                      }}
                    />
                    <Bar dataKey="value" shape={<Custom3DBar />} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Modal Form */}
      <AnimatePresence>
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowForm(false)}
              className="absolute inset-0 bg-zinc-950/60 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white dark:bg-zinc-900 w-full max-w-md rounded-[40px] shadow-2xl overflow-hidden border border-zinc-100 dark:border-zinc-800"
            >
              <div className="p-10">
                <h2 className="text-3xl font-black uppercase tracking-tighter italic mb-8">Nuevo Registro</h2>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label className="block text-[10px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest mb-3">Fecha</label>
                    <input 
                      type="date" 
                      required
                      value={formData.date}
                      onChange={e => setFormData({ ...formData, date: e.target.value })}
                      className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-100 dark:border-zinc-700 rounded-2xl px-5 py-4 focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none transition-all font-bold text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest mb-3">Categoría</label>
                    <div className="grid grid-cols-2 gap-3">
                      {CATEGORIES.map(cat => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setFormData({ ...formData, category: cat.id })}
                          className={cn(
                            "flex items-center gap-3 px-4 py-3 rounded-2xl border text-[10px] font-black uppercase tracking-widest transition-all",
                            formData.category === cat.id 
                              ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 ring-1 ring-emerald-200 dark:ring-emerald-900" 
                              : "bg-white dark:bg-zinc-800 border-zinc-100 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 hover:border-zinc-200 dark:hover:border-zinc-600"
                          )}
                        >
                          <div className={cn(
                            "w-7 h-7 rounded-lg flex items-center justify-center",
                            cat.type === 'income' ? "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400" : "bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-400"
                          )}>
                            {cat.icon}
                          </div>
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {formData.category === 'virtual_wallet' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                    >
                      <label className="block text-[10px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest mb-3">¿Qué Billetera?</label>
                      <input 
                        type="text" 
                        required
                        placeholder="Ej: Mercado Pago, Ualá, Lemon..."
                        value={(formData as any).walletName || ''}
                        onChange={e => setFormData({ ...formData, walletName: e.target.value } as any)}
                        className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-100 dark:border-zinc-700 rounded-2xl px-5 py-4 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all font-bold text-sm"
                      />
                    </motion.div>
                  )}

                  <div>
                    <label className="block text-[10px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest mb-3">Monto ($)</label>
                    <input 
                      type="number" 
                      step="0.01"
                      required
                      placeholder="0.00"
                      value={formData.amount}
                      onChange={e => setFormData({ ...formData, amount: e.target.value })}
                      className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-100 dark:border-zinc-700 rounded-2xl px-5 py-4 text-2xl font-black focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none transition-all placeholder:text-zinc-300 dark:placeholder:text-zinc-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-widest mb-3">Descripción</label>
                    <textarea 
                      placeholder="Detalles del movimiento..."
                      value={formData.description}
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                      className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-100 dark:border-zinc-700 rounded-2xl px-5 py-4 focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none transition-all resize-none h-24 font-bold text-sm"
                    />
                  </div>

                  <div className="flex gap-4 pt-4">
                    <button 
                      type="button"
                      onClick={() => setShowForm(false)}
                      className="flex-1 px-6 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
                    >
                      Cerrar
                    </button>
                    <button 
                      type="submit"
                      className={cn(
                        "flex-1 text-white px-6 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all shadow-xl active:scale-95",
                        currentCategoryInfo?.type === 'income' ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20" : "bg-red-600 hover:bg-red-700 shadow-red-500/20"
                      )}
                    >
                      Confirmar
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
