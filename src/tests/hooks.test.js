import React from 'react';
import ReactDOM from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useLocalStorage } from '../hooks/useLocalStorage.js';
import { useToast } from '../hooks/useToast.js';
import { useCarbonCalculator } from '../hooks/useCarbonCalculator.js';
import { GREEN_HABITS } from '../constants/carbonFactors.js';

// ── Hook Test Harness ────────────────────────────────────────────────────────
function renderHook(hookFn) {
  const result = { current: null };
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = ReactDOM.createRoot(container);

  function TestComponent() {
    result.current = hookFn();
    return null;
  }

  act(() => {
    root.render(<TestComponent />);
  });

  return {
    result,
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    }
  };
}

// ── useLocalStorage Tests ───────────────────────────────────────────────────
describe('useLocalStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('reads initialValue if localStorage is empty', () => {
    const { result, unmount } = renderHook(() => useLocalStorage('test_key', 'default_val'));
    expect(result.current[0]).toBe('default_val');
    unmount();
  });

  it('reads existing item from localStorage', () => {
    localStorage.setItem('test_key', JSON.stringify('stored_val'));
    const { result, unmount } = renderHook(() => useLocalStorage('test_key', 'default_val'));
    expect(result.current[0]).toBe('stored_val');
    unmount();
  });

  it('sets new value in state and localStorage', () => {
    const { result, unmount } = renderHook(() => useLocalStorage('test_key', 'initial'));
    
    act(() => {
      result.current[1]('updated');
    });

    expect(result.current[0]).toBe('updated');
    expect(JSON.parse(localStorage.getItem('test_key'))).toBe('updated');
    unmount();
  });

  it('handles function state updates', () => {
    const { result, unmount } = renderHook(() => useLocalStorage('test_key', 10));
    
    act(() => {
      result.current[1](prev => prev + 5);
    });

    expect(result.current[0]).toBe(15);
    expect(JSON.parse(localStorage.getItem('test_key'))).toBe(15);
    unmount();
  });
});

// ── useToast Tests ──────────────────────────────────────────────────────────
describe('useToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts with empty toasts', () => {
    const { result, unmount } = renderHook(() => useToast());
    expect(result.current.toasts).toEqual([]);
    unmount();
  });

  it('adds and removes a toast', () => {
    const { result, unmount } = renderHook(() => useToast());
    let id;
    
    act(() => {
      id = result.current.addToast('Test message', 'success', 0); // 0 means no auto-dismiss
    });

    expect(result.current.toasts.length).toBe(1);
    expect(result.current.toasts[0].message).toBe('Test message');
    expect(result.current.toasts[0].type).toBe('success');
    expect(result.current.toasts[0].id).toBe(id);

    act(() => {
      result.current.removeToast(id);
    });

    expect(result.current.toasts.length).toBe(0);
    unmount();
  });

  it('automatically removes toast after duration', () => {
    const { result, unmount } = renderHook(() => useToast());
    
    act(() => {
      result.current.addToast('Auto dismiss', 'info', 1000);
    });

    expect(result.current.toasts.length).toBe(1);

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(result.current.toasts.length).toBe(0);
    unmount();
  });
});

// ── useCarbonCalculator Tests ───────────────────────────────────────────────
describe('useCarbonCalculator', () => {
  const sampleLogs = [
    { id: 1, category: 'Transport', type: 'Petrol Car', amount: 10, co2: 1.8, date: '2026-06-10' },
    { id: 2, category: 'Energy', type: 'Electricity (Global)', amount: 5, co2: 2.0, date: '2026-06-10' }
  ];
  const offsetCredits = 0.8;
  const lifestyleChoices = { transitEV: false, greenTariff: false };
  const lifetimeXP = 120;

  it('calculates computed carbon metrics correctly', () => {
    const { result, unmount } = renderHook(() =>
      useCarbonCalculator(sampleLogs, offsetCredits, lifestyleChoices, GREEN_HABITS, lifetimeXP)
    );

    const metrics = result.current;
    
    // Gross = 1.8 + 2.0 = 3.8
    expect(metrics.grossCO2).toBe(3.8);
    // Net = Gross - offsets = 3.8 - 0.8 = 3.0
    expect(metrics.netCO2).toBe(3.0);
    // Active days = unique dates = 1
    expect(metrics.activeDays).toBe(1);
    // Daily Averages
    expect(metrics.dailyAvgGrossCO2).toBe(3.8);
    expect(metrics.dailyAvgNetCO2).toBe(3.0);
    
    // Intensity per entry = netCO2 / log length = 3 / 2 = 1.5
    expect(metrics.intensityPerEntry).toBe(1.5);

    // Eco tier evaluation (for daily avg net = 3.0, should be Eco Champion)
    expect(metrics.ecoTier.name).toBe('Eco Champion');

    // Level progress evaluation (for lifetimeXP = 120)
    // Level 3 is Eco Sapling (100 - 199 XP)
    expect(metrics.userLevel.name).toBe('Eco Sapling');
    expect(metrics.userLevel.title).toBe('🌳 Eco Sapling');
    expect(metrics.userLevel.xpToNext).toBe(80); // next min is 200 (Tree Guardian)

    unmount();
  });
});
