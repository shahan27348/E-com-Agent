import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  className?: string;
  variant?: 'button' | 'pill' | 'compact';
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  theme,
  toggleTheme,
  className,
  variant = 'pill'
}) => {
  const isDark = theme === 'dark';

  if (variant === 'compact') {
    return (
      <button
        onClick={toggleTheme}
        type="button"
        aria-label="Toggle theme"
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        className={cn(
          "w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 border cursor-pointer",
          isDark
            ? "bg-zinc-800 text-amber-400 border-zinc-700 hover:bg-zinc-700 hover:text-amber-300"
            : "bg-white text-zinc-700 border-black/10 hover:bg-zinc-100 hover:text-zinc-900 shadow-sm",
          className
        )}
      >
        {isDark ? <Sun size={16} /> : <Moon size={16} />}
      </button>
    );
  }

  return (
    <button
      onClick={toggleTheme}
      type="button"
      aria-label="Toggle dark mode"
      className={cn(
        "flex items-center justify-between w-full px-4 py-3 rounded-full text-[14px] font-medium transition-all duration-200 border cursor-pointer",
        isDark
          ? "bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800/80"
          : "bg-white border-black/5 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100/80 shadow-sm",
        className
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "w-6 h-6 rounded-full flex items-center justify-center transition-colors",
            isDark ? "bg-amber-500/20 text-amber-400" : "bg-zinc-100 text-zinc-700"
          )}
        >
          {isDark ? <Sun size={14} /> : <Moon size={14} />}
        </div>
        <span>{isDark ? "Dark Mode" : "Light Mode"}</span>
      </div>

      <div
        className={cn(
          "w-10 h-5 rounded-full p-0.5 transition-colors relative flex items-center shrink-0",
          isDark ? "bg-amber-500" : "bg-zinc-300"
        )}
      >
        <div
          className={cn(
            "w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-200",
            isDark ? "translate-x-5" : "translate-x-0"
          )}
        />
      </div>
    </button>
  );
};
