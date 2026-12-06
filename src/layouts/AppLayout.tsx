import React from 'react';
import { AlertTriangle, BookOpen, Home, Music, Settings, Sparkles, Users } from 'lucide-react';

export type NavSection = 'home' | 'campaigns' | 'characters' | 'wizard' | 'settings';

export function AppLayout({
  activeNav,
  onNavigate,
  children,
  aiKeyMissing = false,
}: {
  activeNav: NavSection;
  onNavigate: (nav: NavSection) => void;
  children: React.ReactNode;
  aiKeyMissing?: boolean;
}) {
  const navItems: Array<{ id: NavSection; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Início', icon: <Home className="h-4 w-4" /> },
    { id: 'campaigns', label: 'Campanhas', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'characters', label: 'Personagens', icon: <Users className="h-4 w-4" /> },
    { id: 'wizard', label: 'Criar Personagem', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'settings', label: 'Configurações', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#141311] text-[#f2ece1]">
      <aside className="flex w-64 shrink-0 flex-col border-r border-[#2c261e] bg-[#181613]">
        <div className="flex items-center gap-3 border-b border-[#2c261e] px-5 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#c89d4a]/50 bg-[#c89d4a]/15 text-[#e6c073]">
            <Music className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-sm font-bold tracking-wider text-[#f3e8d2]">
              RPG MUSIC FORGE
            </div>
            <div className="text-[11px] text-[#9b8f7a]">Grimório &amp; Identidade</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-all ${
                  active
                    ? 'border border-[#c89d4a]/45 bg-[#c89d4a]/15 text-[#f7dca2] shadow-sm'
                    : 'border border-transparent text-[#bfb5a4] hover:bg-[#221f1a] hover:text-[#f2ece1]'
                }`}
              >
                <span className={active ? 'text-[#e3b963]' : 'text-[#8e826e]'}>{item.icon}</span>
                <span>{item.label}</span>
                {item.id === 'settings' && aiKeyMissing && (
                  <AlertTriangle
                    aria-label="Chave de IA não configurada"
                    className="ml-auto h-4 w-4 text-amber-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#2c261e] px-5 py-3 text-[11px] text-[#7a7060]">
          D&amp;D 2014 / 2024 • Offline-First
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto bg-[#141311] px-8 py-7">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
