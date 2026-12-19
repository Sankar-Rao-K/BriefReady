// Lets a reviewer in without an account: one click opens a sample project (event rule 31).
import React, { useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import { signInAsDemo } from '../lib/projects.js';

export default function DemoButton({ onStart }) {
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    setBusy(true);
    let canSave = true;
    try {
      await signInAsDemo();
    } catch {
      canSave = false; // the sample still opens; only saving and client links need the login
    }
    await onStart(canSave);
    setBusy(false);
  }

  return (
    <div className="rounded-2xl glossy-surface border border-[#5EEAD4]/45 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
      <div>
        <p className="font-display text-base font-bold text-white">New here? Try the demo</p>
        <p className="text-xs sm:text-sm text-sky-100/85 mt-0.5">
          Opens a sample client chat, ready to explore. No account or sign-up needed.
        </p>
      </div>
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        className="min-h-[44px] shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl glossy-btn cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
        <span>{busy ? 'Opening…' : 'Try the demo'}</span>
      </button>
    </div>
  );
}
