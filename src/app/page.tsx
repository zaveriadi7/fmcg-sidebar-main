"use client";

import PluggableSidebar from "@/components/Pluggablesidebar";

export default function Page() {
  // No buttons, no toggle logic — the parent controls it via postMessage
  return (
    <div className="h-screen w-full bg-gradient-to-br from-slate-50 via-white to-purple-50 relative overflow-hidden">
      {/* Subtle background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-purple-200/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-pink-200/10 rounded-full blur-3xl" />
      </div>
      
      <PluggableSidebar />
    </div>
  );
}
