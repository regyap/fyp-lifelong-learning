import React from "react";
import { Link } from "react-router-dom";

export default function InterviewStudio() {
  const url = import.meta.env.VITE_INTERVIEW_STUDIO_URL || "http://127.0.0.1:8765";
  const returnPath = localStorage.getItem("userDomain") === "Recruiter" ? "/dashboard" : "/welcome";
  return (
    <main className="min-h-screen bg-gray-100 p-8">
      <div className="mx-auto max-w-4xl rounded-2xl bg-white p-8 shadow">
        <Link to={returnPath} className="text-blue-700">← Back to dashboard</Link>
        <p className="mt-6 text-sm font-semibold text-teal-700">AIJA · INTERVIEW LAB</p>
        <h1 className="mt-1 text-3xl font-bold">Interview Studio</h1>
        <p className="mt-3 text-gray-600">Practice as a candidate or interviewer in a separate, opt-in workspace with conversational agents and optional local camera framing.</p>
        <div className="my-6 rounded-xl border border-gray-200 bg-gray-50 p-5">
          <h2 className="font-semibold">Start the local service</h2>
          <p className="mt-2 text-sm text-gray-600">From the repository root, run:</p>
          <code className="mt-3 block rounded bg-gray-900 p-3 text-white">python interview-studio/server.py</code>
          <p className="mt-3 text-sm text-gray-600">The demo requires Python only. Optional GPT Astra and YOLO dependencies are documented in interview-studio/README.md.</p>
        </div>
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-block rounded-lg bg-teal-700 px-5 py-3 font-semibold text-white">Launch Interview Studio ↗</a>
        <p className="mt-5 text-sm text-gray-500">Practice only. Camera data stays local. Evidence review does not determine honesty or hiring suitability. This module does not access AIJA's production database.</p>
      </div>
    </main>
  );
}
