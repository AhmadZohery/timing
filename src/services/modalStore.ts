import { useState, useEffect, useRef } from 'react';

export type ModalId =
  | 'onboarding'
  | 'historyArchive'
  | 'settingsBackup'
  | 'prayerLocation'
  | 'notificationPermission'
  | 'dailyPrideTicket'
  | 'sleepRest'
  | 'quranPageGrid'
  | 'smartTasbih'
  | 'zeroInertia'
  | 'retrospectiveNotes'
  | 'evaluationReport'
  | 'aiCoach'
  | 'languageQuiz'
  | 'warmupPyramid'
  | 'scheduleAnomaly'
  | 'quickCommandPalette'
  | 'faithAudioSanctuary';

interface ModalState {
  activeModal: ModalId | null;
  props: Record<string, any>;
}

export interface OverlayStackEntry {
  id: string;
  close: () => void;
}

export type OverlaySyncTuple = readonly [id: string, isOpen: boolean, close: () => void];

type ModalListener = (state: ModalState) => void;

class ModalStore {
  private state: ModalState = {
    activeModal: null,
    props: {},
  };
  private listeners: Set<ModalListener> = new Set();
  private overlayStack: OverlayStackEntry[] = [];

  public getState(): ModalState {
    return this.state;
  }

  public open(modalId: ModalId, props: Record<string, any> = {}) {
    this.state = { activeModal: modalId, props };
    this.notify();
  }

  public close() {
    this.state = { activeModal: null, props: {} };
    this.notify();
  }

  public isOpen(modalId: ModalId): boolean {
    return this.state.activeModal === modalId;
  }

  /**
   * Push an open overlay onto the LIFO stack used by Android hardware back button.
   * Returns a cleanup function that removes this specific registration.
   */
  public registerOverlay(id: string, close: () => void): () => void {
    this.overlayStack = this.overlayStack.filter((item) => item.id !== id);
    const entry: OverlayStackEntry = { id, close };
    this.overlayStack.push(entry);
    return () => {
      this.overlayStack = this.overlayStack.filter((item) => item !== entry);
    };
  }

  /**
   * Closes the top-most open overlay if any exists; returns true if an overlay was closed.
   */
  public closeTopOverlay(): boolean {
    if (this.state.activeModal !== null) {
      this.close();
      return true;
    }
    const top = this.overlayStack.pop();
    if (!top) return false;
    try {
      top.close();
    } catch (e) {
      console.error('Overlay close error:', e);
    }
    return true;
  }

  public hasOpenOverlays(): boolean {
    return this.state.activeModal !== null || this.overlayStack.length > 0;
  }

  public getOverlayStackIds(): string[] {
    return this.overlayStack.map((item) => item.id);
  }

  public clearOverlayStack(): void {
    this.overlayStack = [];
  }

  public subscribe(listener: ModalListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => {
      try {
        fn(this.state);
      } catch (e) {
        console.error('ModalStore notify error:', e);
      }
    });
  }
}

export const modalStore = new ModalStore();

export const useModalStore = () => {
  const [modalState, setModalState] = useState<ModalState>(() => modalStore.getState());

  useEffect(() => {
    return modalStore.subscribe(setModalState);
  }, []);

  return {
    activeModal: modalState.activeModal,
    modalProps: modalState.props,
    openModal: (id: ModalId, props?: Record<string, any>) => modalStore.open(id, props),
    closeModal: () => modalStore.close(),
    isOpen: (id: ModalId) => modalState.activeModal === id,
  };
};

/**
 * Registers a single overlay with the hardware-back LIFO stack while open.
 */
export function useOverlayBackHandler(id: string, isOpen: boolean, onClose: () => void): void {
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;
    return modalStore.registerOverlay(id, () => closeRef.current());
  }, [id, isOpen]);
}

/**
 * Keeps a list of App-level modal booleans synchronized in open-order with modalStore's LIFO stack.
 */
export function useOverlayStackSync(entries: ReadonlyArray<OverlaySyncTuple>): void {
  const activeRegistrationsRef = useRef<Map<string, () => void>>(new Map());
  const closeHandlersRef = useRef<Map<string, () => void>>(new Map());

  useEffect(() => {
    const activeMap = activeRegistrationsRef.current;
    const handlersMap = closeHandlersRef.current;

    for (const [id, isOpen, close] of entries) {
      handlersMap.set(id, close);
      const registered = activeMap.has(id);
      if (isOpen && !registered) {
        const unregister = modalStore.registerOverlay(id, () => {
          handlersMap.get(id)?.();
        });
        activeMap.set(id, unregister);
      } else if (!isOpen && registered) {
        activeMap.get(id)?.();
        activeMap.delete(id);
      }
    }
  });

  useEffect(() => {
    const activeMap = activeRegistrationsRef.current;
    return () => {
      activeMap.forEach((unregister) => unregister());
      activeMap.clear();
    };
  }, []);
}
