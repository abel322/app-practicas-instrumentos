'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Drum, Music, Menu, X, Sparkles, AudioWaveform, Plus, Target, KeyboardMusic } from 'lucide-react';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

export const GlobalNavbar: React.FC = () => {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Determinar pestaña activa
  const isDrumsActive = pathname === '/' || pathname.startsWith('/drums') || pathname.startsWith('/practice');
  const isStringsActive = pathname.startsWith('/strings');
  const isPianoHarmonyActive = pathname.startsWith('/piano-harmony');
  const isPianoActive = (pathname.startsWith('/piano') && !isPianoHarmonyActive) || pathname.startsWith('/keys');
  const isFretboardActive = pathname.startsWith('/fretboard') || pathname.startsWith('/harmonics');
  const isMasteryActive = pathname.startsWith('/mastery');
  const isBuilderActive = pathname.startsWith('/admin') || pathname.startsWith('/studio-builder');

  const navLinks = [
    {
      name: 'Batería (Drum Lab)',
      href: '/',
      icon: Drum,
      active: isDrumsActive,
      badge: 'Runway',
      badgeClass: 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-zinc-400',
    },
    {
      name: 'Cuerdas (Bajo / Guitarra)',
      href: '/strings',
      icon: Music,
      active: isStringsActive,
      badge: 'Tablatura',
      badgeClass: 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-zinc-400',
    },
    {
      name: 'Teclas (Piano Lab)',
      href: '/piano',
      icon: KeyboardMusic,
      active: isPianoActive,
      badge: 'RUNWAY',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/40 shadow-[0_0_10px_rgba(245,158,11,0.2)]',
    },
    {
      name: '🎸 Diapasón & Armonía',
      href: '/fretboard',
      icon: Sparkles,
      active: isFretboardActive,
      badge: 'EXPLORADOR',
      badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 shadow-[0_0_10px_rgba(16,185,129,0.2)]',
    },
    {
      name: '🎹 Teclado & Armonía',
      href: '/piano-harmony',
      icon: KeyboardMusic,
      active: isPianoHarmonyActive,
      badge: 'EXPLORADOR',
      badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 shadow-[0_0_10px_rgba(16,185,129,0.2)]',
    },
    {
      name: '🎯 Ruta Técnica',
      href: '/mastery',
      icon: Target,
      active: isMasteryActive,
      badge: 'NIVELES',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/40 shadow-[0_0_10px_rgba(245,158,11,0.2)]',
    },
    {
      name: 'Studio Builder',
      href: '/admin/builder',
      icon: Plus,
      active: isBuilderActive,
      badge: 'Editor',
      badgeClass: 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-zinc-400',
    },
  ];

  return (
    <header className="sticky top-0 z-50 w-full backdrop-blur-md bg-[#dce2ec]/90 dark:bg-slate-950/90 border-b border-slate-300 dark:border-slate-800 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Marca / Logo */}
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0891b2] to-cyan-700 dark:from-cyan-500 dark:to-cyan-700 flex items-center justify-center text-white dark:text-zinc-950 font-bold shadow-sm dark:shadow-[0_0_15px_rgba(6,182,212,0.4)] group-hover:scale-105 transition-transform">
            <AudioWaveform className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-black tracking-tight text-slate-900 dark:text-white group-hover:text-[#0891b2] dark:group-hover:text-cyan-300 transition-colors flex items-center gap-1.5">
              SOUNDLAB <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#0891b2]/15 text-[#0891b2] dark:bg-cyan-500/20 dark:text-cyan-400 font-mono font-bold">STUDIO</span>
            </span>
            <span className="text-[10px] text-slate-600 dark:text-zinc-400 font-medium hidden xs:inline-block">Entorno de Práctica Musical</span>
          </div>
        </Link>

        {/* Navegación Desktop */}
        <nav className="hidden lg:flex items-center gap-1.5 p-1 rounded-2xl bg-slate-300/60 dark:bg-zinc-900/60 border border-slate-300/80 dark:border-white/5">
          {navLinks.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative px-2.5 xl:px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors select-none ${
                  link.active 
                    ? 'text-white dark:text-zinc-950 font-bold' 
                    : 'text-slate-700 hover:text-slate-950 hover:bg-slate-300/60 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-transparent'
                }`}
              >
                {link.active && (
                  <motion.div
                    layoutId="activeNavPill"
                    className="absolute inset-0 rounded-xl bg-[#0891b2] dark:bg-cyan-400 shadow-sm dark:shadow-[0_0_20px_rgba(34,211,238,0.4)]"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">{link.name}</span>
                <span
                  className={`relative z-10 text-[9px] px-1.5 py-0.5 rounded-full font-mono uppercase font-bold transition-colors ${
                    link.active 
                      ? 'bg-black/20 text-white dark:bg-zinc-950/20 dark:text-zinc-950' 
                      : link.badgeClass
                  }`}
                >
                  {link.badge}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Extremo Derecho: Indicador de Estado, Conmutador Tema y Hamburguesa */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Indicador de Estado del Sistema */}
          <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-slate-600 dark:text-zinc-400">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] text-slate-700 dark:text-zinc-400 font-medium">Web Audio Listo</span>
          </div>

          {/* Botón de Modo Día / Noche */}
          <ThemeToggle />

          {/* Botón Hamburguesa Móvil */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors"
            aria-label="Abrir menú de navegación"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Menú Desplegable Móvil (Framer Motion) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="lg:hidden border-b border-slate-300 dark:border-slate-800 bg-[#dce2ec]/95 dark:bg-slate-950/95 backdrop-blur-2xl px-4 py-4 overflow-hidden"
          >
            <div className="flex flex-col gap-2">
              {navLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between p-3 rounded-xl border text-sm font-semibold transition-all ${
                      link.active
                        ? 'bg-[#0891b2] text-white border-[#0891b2] shadow-sm font-bold dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30'
                        : 'bg-white/80 dark:bg-zinc-900/40 border-slate-300/80 dark:border-white/5 text-slate-700 dark:text-zinc-300 hover:bg-slate-300/60 hover:text-slate-950 dark:hover:bg-white/10 dark:hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-4 h-4 text-[#0891b2] dark:text-cyan-400" />
                      <span>{link.name}</span>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase font-bold ${link.badgeClass}`}>
                      {link.badge}
                    </span>
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default GlobalNavbar;
