'use client';

import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';

const REVIEWS = [
  { name: 'Amara Okonkwo', role: 'Entrepreneur, Lagos', text: 'Seattle Harbor Bank made moving money between my businesses effortless. The dashboard is clear and the security feels solid.', stars: 5 },
  { name: 'James Chen', role: 'Software Engineer, Seattle', text: 'I switched from my old bank and the difference is night and day. Instant transfers and real-time alerts are exactly what I needed.', stars: 5 },
  { name: 'Sofia Reyes', role: 'Designer, Austin', text: 'Beautiful interface and excellent support. Opening an account took minutes and the email verification was smooth.', stars: 5 },
  { name: 'Kwame Mensah', role: 'Trader, Accra', text: 'Finally a bank that understands crypto-aware customers. The live market feel and clean transaction history keep me confident.', stars: 5 },
  { name: 'Elena Petrova', role: 'Consultant, London', text: 'Premium experience from day one. Statements, cards, and transfers all live in one polished place.', stars: 5 },
  { name: 'Marcus Johnson', role: 'Real Estate Investor', text: 'The monthly activity view and quick actions save me time every week. Highly recommend for serious banking.', stars: 5 },
  { name: 'Aisha Rahman', role: 'Founder, Dubai', text: 'Secure, fast, and professional. The support team answered within minutes when I needed help with a transfer.', stars: 5 },
  { name: 'Lucas Moreau', role: 'Photographer, Paris', text: 'Love the modern design. It feels like a real private bank, not another generic app.', stars: 5 },
  { name: 'Priya Sharma', role: 'Product Manager, NYC', text: 'Two-factor auth and clear balances give me peace of mind. The app updates instantly wherever I am.', stars: 5 },
  { name: 'David Okeke', role: 'Business Owner, Abuja', text: 'Best digital banking experience I have had. Clean, reliable, and built for people who actually use their money.', stars: 5 },
];

export function ReviewsCarousel() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % REVIEWS.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, []);

  const review = REVIEWS[index];

  return (
    <section className="bg-navy-950 py-16 text-white sm:py-24">
      <div className="container-harbor">
        <div className="mb-10 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-300">Trusted by customers</p>
          <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">What people say</h2>
        </div>

        <div className="mx-auto max-w-2xl rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-sm">
          <div className="flex gap-1 text-gold-300">
            {Array.from({ length: review.stars }).map((_, i) => (
              <Star key={i} className="h-4 w-4 fill-current" />
            ))}
          </div>
          <p className="mt-6 text-lg leading-relaxed text-white/90">&ldquo;{review.text}&rdquo;</p>
          <div className="mt-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gold-400/20 text-sm font-bold text-gold-200">
              {review.name.charAt(0)}
            </div>
            <div>
              <p className="font-semibold">{review.name}</p>
              <p className="text-xs text-white/60">{review.role}</p>
            </div>
          </div>

          <div className="mt-8 flex justify-center gap-1.5">
            {REVIEWS.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Review ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-gold-300' : 'w-1.5 bg-white/30'}`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
