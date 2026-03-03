"use client"

import { useState, useEffect } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

interface Slide {
  id: number
  title: string
  description: string
  icon: React.ReactNode
  color: string
}

interface SlideshowProps {
  slides: Slide[]
  autoPlayInterval?: number
}

export function Slideshow({ slides, autoPlayInterval = 5000 }: SlideshowProps) {
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length)
    }, autoPlayInterval)

    return () => clearInterval(interval)
  }, [slides.length, autoPlayInterval])

  const nextSlide = () => {
    setActiveIndex((current) => (current + 1) % slides.length)
  }

  const prevSlide = () => {
    setActiveIndex((current) => (current - 1 + slides.length) % slides.length)
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/80 to-zinc-800/60 backdrop-blur-sm">
      <div className="relative h-48">
        {slides.map((slide, index) => (
          <div
            key={slide.id}
            className={`absolute inset-0 flex items-center gap-6 p-6 transition-all duration-700 ${
              index === activeIndex
                ? "opacity-100 translate-x-0"
                : index < activeIndex
                ? "opacity-0 -translate-x-full"
                : "opacity-0 translate-x-full"
            }`}
          >
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-2xl shadow-lg"
              style={{ backgroundColor: `${slide.color}20`, color: slide.color }}
            >
              {slide.icon}
            </div>
            <div className="flex-1">
              <h3 className="mb-1 text-lg font-semibold text-zinc-50">{slide.title}</h3>
              <p className="text-sm text-zinc-400">{slide.description}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Navigation */}
      <div className="absolute bottom-4 right-4 flex items-center gap-2">
        <button
          onClick={prevSlide}
          className="rounded-lg border border-zinc-700 bg-zinc-800/50 p-1.5 text-zinc-400 transition-colors hover:border-amber-400/50 hover:text-amber-400"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex gap-1.5">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => setActiveIndex(index)}
              className={`h-1.5 rounded-full transition-all ${
                index === activeIndex
                  ? "w-6 bg-amber-400"
                  : "w-1.5 bg-zinc-700 hover:bg-zinc-600"
              }`}
            />
          ))}
        </div>
        <button
          onClick={nextSlide}
          className="rounded-lg border border-zinc-700 bg-zinc-800/50 p-1.5 text-zinc-400 transition-colors hover:border-amber-400/50 hover:text-amber-400"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

