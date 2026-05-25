import { create } from 'zustand';

interface UIStore {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  authModalOpen: boolean;
  authModalView: 'login' | 'signup';
  openAuthModal: (view?: 'login' | 'signup') => void;
  closeAuthModal: () => void;
  // Walkthrough state
  walkthroughActive: boolean;
  walkthroughStep: number;
  walkthroughShowWelcome: boolean;
  walkthroughTransitioning: boolean;
  startWalkthrough: () => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (step: number) => void;
  endWalkthrough: () => void;
  dismissWelcome: () => void;
  setTransitioning: (v: boolean) => void;
  checkFirstVisit: () => void;
}

export const useUIStore = create<UIStore>((set) => ({
  sidebarOpen: false,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  authModalOpen: false,
  authModalView: 'login',
  openAuthModal: (view = 'login') => set({ authModalOpen: true, authModalView: view }),
  closeAuthModal: () => set({ authModalOpen: false }),

  // Walkthrough
  walkthroughActive: false,
  walkthroughStep: 0,
  walkthroughShowWelcome: false,
  walkthroughTransitioning: false,

  startWalkthrough: () =>
    set({ walkthroughActive: true, walkthroughStep: 0, walkthroughShowWelcome: false }),

  nextStep: () =>
    set((s) => ({ walkthroughStep: s.walkthroughStep + 1 })),

  prevStep: () =>
    set((s) => ({ walkthroughStep: Math.max(0, s.walkthroughStep - 1) })),

  goToStep: (step) => set({ walkthroughStep: step }),

  endWalkthrough: () => {
    try { localStorage.setItem('commtrack_walkthrough_completed', 'true'); } catch {}
    set({ walkthroughActive: false, walkthroughStep: 0, walkthroughShowWelcome: false });
  },

  dismissWelcome: () => {
    try { localStorage.setItem('commtrack_walkthrough_completed', 'true'); } catch {}
    set({ walkthroughShowWelcome: false });
  },

  setTransitioning: (v) => set({ walkthroughTransitioning: v }),

  checkFirstVisit: () => {
    try {
      const completed = localStorage.getItem('commtrack_walkthrough_completed');
      if (!completed) {
        set({ walkthroughShowWelcome: true });
      }
    } catch {}
  },
}));
