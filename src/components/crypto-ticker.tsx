'use client';

import { useEffect, useState } from 'react';
import { TrendingUp, ArrowUpRight, ArrowDownRight } from 'lucide-react';

const PAIRS = [
  { symbol: 'BTC', name: 'Bitcoin', color: 'from-amber-500 to-orange-600' },
  { symbol: 'ETH', name: 'Ethereum', color: 'from-indigo-500 to-purple-600' },
  { symbol: 'SOL', name: 'Solana', color: 'from-teal-400 to-cyan-600' },
  { symbol: 'USDC', name: 'USD Coin', color: 'from-blue-500 to-sky-600' },
];

function randomTx() {
  const pair = PAIRS[Math.floor(Math.random() * PAIRS.length)];
  const side = Math.random() > 0.45 ? 'BUY' : 'SELL';
  const amount = (Math.random() * 2.5 + 0.05).toFixed(4);
  const price = pair.symbol === 'BTC' ? 94000 + Math.random() * 2000 : pair.symbol === 'ETH' ? 3400 + Math.random() * 200 : pair.symbol === 'SOL' ? 180 + Math.random() * 20 : 1;
  return {
    id: Math.random().toString(36).slice(2),
    pair,
    side,
    amount,
    price: price.toFixed(2),
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  };
}

export function LiveCryptoTicker() {
  const [txs, setTxs] = useState(() => Array.from({ length: 6 }, randomTx));

  useEffect(() => {
    const id = window.setInterval(() => {
      setTxs((prev) => [randomTx(), ...prev.slice(0, 5)]);
    }, 2800);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-gold-600" />
          <p className="text-sm font-bold text-navy-950">Live market activity</p>
        </div>
        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-emerald-600">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> Live
        </span>
      </div>
      <ul className="space-y-2">
        {txs.map((tx) => (
          <li key={tx.id} className="flex items-center justify-between rounded-xl bg-navy-50/60 px-3 py-2 text-xs">
            <div className="flex items-center gap-2">
              <span className={`flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br ${tx.pair.color} text-[10px] font-bold text-white`}>
                {tx.pair.symbol.slice(0, 2)}
              </span>
              <div>
                <p className="font-semibold text-navy-950">{tx.side} {tx.amount} {tx.pair.symbol}</p>
                <p className="text-[10px] text-navy-500">{tx.time}</p>
              </div>
            </div>
            <div className={`flex items-center gap-0.5 font-bold tabular-nums ${tx.side === 'BUY' ? 'text-emerald-600' : 'text-navy-700'}`}>
              {tx.side === 'BUY' ? <ArrowDownRight className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
              ${tx.price}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CryptoVisualSection() {
  return (
    <section className="bg-white py-16 sm:py-24">
      <div className="container-harbor grid items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-700">Digital assets</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-navy-950 sm:text-4xl">Banking that understands modern money</h2>
          <p className="mt-4 text-base leading-relaxed text-navy-700">
            Track activity, move funds, and stay informed with a premium experience built for people who use both traditional banking and digital assets.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            {PAIRS.map((p) => (
              <div key={p.symbol} className={`rounded-2xl bg-gradient-to-br ${p.color} p-4 text-white shadow-sm`}>
                <p className="text-xs font-bold opacity-80">{p.name}</p>
                <p className="mt-1 text-xl font-bold">{p.symbol}</p>
              </div>
            ))}
          </div>
        </div>
        <LiveCryptoTicker />
      </div>
    </section>
  );
}
