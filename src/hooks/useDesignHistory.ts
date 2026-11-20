import { useState, useCallback, useEffect, useRef } from 'react';
import { DesignProject } from '../types/design';

export function useDesignHistory(initialProject: DesignProject) {
  const [past, setPast] = useState<DesignProject[]>([]);
  const [present, setPresent] = useState<DesignProject>(initialProject);
  const [future, setFuture] = useState<DesignProject[]>([]);

  // Ref to hold current present for drag tracking without stale closures
  const presentRef = useRef(present);
  presentRef.current = present;

  // Snapshot before drag starts
  const dragSnapshotRef = useRef<DesignProject | null>(null);

  const startDragSnapshot = useCallback(() => {
    dragSnapshotRef.current = JSON.parse(JSON.stringify(presentRef.current));
  }, []);

  const endDragSnapshot = useCallback(() => {
    if (dragSnapshotRef.current) {
      const prev = dragSnapshotRef.current;
      const curr = presentRef.current;
      const changed = JSON.stringify(prev.layers) !== JSON.stringify(curr.layers);
      if (changed) {
        setPast((oldPast) => [...oldPast.slice(-49), prev]);
        setFuture([]);
      }
      dragSnapshotRef.current = null;
    }
  }, []);

  // Update present and push previous to past
  const setProjectWithHistory = useCallback(
    (newProjectOrUpdater: DesignProject | ((prev: DesignProject) => DesignProject)) => {
      setPast((oldPast) => [...oldPast.slice(-49), JSON.parse(JSON.stringify(presentRef.current))]);
      setPresent((prev) => {
        const next =
          typeof newProjectOrUpdater === 'function'
            ? newProjectOrUpdater(prev)
            : newProjectOrUpdater;
        return next;
      });
      setFuture([]);
    },
    []
  );

  // Update present continuously without pushing to history (used during active mouse dragging)
  const setProjectLive = useCallback(
    (newProjectOrUpdater: DesignProject | ((prev: DesignProject) => DesignProject)) => {
      setPresent((prev) =>
        typeof newProjectOrUpdater === 'function' ? newProjectOrUpdater(prev) : newProjectOrUpdater
      );
    },
    []
  );

  const undo = useCallback(() => {
    setPast((oldPast) => {
      if (oldPast.length === 0) return oldPast;
      const previous = oldPast[oldPast.length - 1];
      const newPast = oldPast.slice(0, oldPast.length - 1);

      setFuture((oldFuture) => [presentRef.current, ...oldFuture.slice(0, 49)]);
      setPresent(previous);
      return newPast;
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((oldFuture) => {
      if (oldFuture.length === 0) return oldFuture;
      const next = oldFuture[0];
      const newFuture = oldFuture.slice(1);

      setPast((oldPast) => [...oldPast.slice(-49), presentRef.current]);
      setPresent(next);
      return newFuture;
    });
  }, []);

  const canUndo = past.length > 0;
  const canRedo = future.length > 0;

  // Global Keyboard listener for Ctrl+Z, Cmd+Z, Ctrl+Y, Ctrl+Shift+Z, Cmd+Shift+Z
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const isModifier = isMac ? e.metaKey : e.ctrlKey;

      if (isModifier && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          redo();
        } else {
          e.preventDefault();
          undo();
        }
      } else if (isModifier && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  return {
    project: present,
    setProject: setProjectWithHistory,
    setProjectLive,
    startDragSnapshot,
    endDragSnapshot,
    undo,
    redo,
    canUndo,
    canRedo,
    pastCount: past.length,
    futureCount: future.length,
  };
}
