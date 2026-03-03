"use client"

import { Sidebar } from "@/components/dashboard/sidebar"

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen bg-zinc-950 relative">
      <Sidebar />
      <main className="flex-1 lg:ml-64 bg-zinc-950 relative z-0">
        <div className="min-h-screen p-6 lg:p-8">{children}</div>
      </main>
    </div>
  )
}

