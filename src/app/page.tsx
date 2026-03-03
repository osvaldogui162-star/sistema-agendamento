"use client"

import { Button } from "@/components/ui/button"
import { LanguageSelector } from "@/components/ui/language-selector"
import { useI18n } from "@/lib/i18n/provider"
import { type LocaleCode } from "@/lib/i18n/utils"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import {
  Package,
  TrendingUp,
  Sparkles,
  Check,
  Calendar,
  Users,
  BarChart3,
  Bell,
  Smartphone,
  Shield,
} from "lucide-react"

const slides = [
  {
    id: 1,
    imageUrl: "https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=1200&h=800&fit=crop&q=80",
    alt: "Barbeiro profissional a cortar cabelo",
  },
  {
    id: 2,
    imageUrl: "https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=1200&h=800&fit=crop&q=80",
    alt: "Barbeiro a fazer corte moderno",
  },
  {
    id: 3,
    imageUrl: "https://images.unsplash.com/photo-1622296242916-c28dd47c3a1a?w=1200&h=800&fit=crop&q=80",
    alt: "Profissional de barbearia a trabalhar",
  },
  {
    id: 4,
    imageUrl: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=1200&h=800&fit=crop&q=80",
    alt: "Detalhe de barba e acabamento profissional",
  },
]

function HeroSlideshow() {
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length)
    }, 6000)

    return () => clearInterval(interval)
  }, [])

  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 animate__animated animate__fadeIn">
      {slides.map((slide, index) => (
        <div
          key={slide.id}
          className={`absolute inset-0 transition-all duration-[1600ms] ease-out ${
            index === activeIndex
              ? "opacity-100 scale-110"
              : "opacity-0 scale-100"
          }`}
        >
          <Image
            src={slide.imageUrl}
            alt={slide.alt}
            fill
            priority={index === 0}
            sizes="100vw"
            className="object-cover"
          />
        </div>
      ))}

      {/* Overlay simples com estatísticas */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950/55 via-zinc-950/15 to-transparent" />
      <div className="pointer-events-none absolute left-5 bottom-5 flex items-center gap-3 rounded-full bg-zinc-950/85 px-4 py-2 text-[11px] text-zinc-100 shadow-[0_18px_45px_rgba(0,0,0,0.7)] backdrop-blur-md">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-zinc-950">
          <Sparkles className="h-3 w-3" />
        </div>
        <span className="font-semibold tracking-[0.16em] uppercase text-zinc-300">
          +500 barbearias • 4.9 ★
        </span>
      </div>
    </div>
  )
}

export default function Home() {
  const router = useRouter()
  const { locale, changeLocale, t } = useI18n()

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50">
      {/* HERO FULLSCREEN COM SLIDESHOW EM WIDTH 100% */}
      <section className="relative w-full min-h-[90vh] overflow-hidden bg-zinc-950">
        {/* Slideshow como background em toda a largura */}
        <div className="absolute inset-0">
          <HeroSlideshow />
        </div>

        {/* Overlay de gradiente para legibilidade, mantendo as imagens bem visíveis */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-zinc-950/70 via-zinc-950/30 to-zinc-950/90" />

        {/* Conteúdo por cima da imagem */}
        <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-between px-6 pt-6 pb-12 lg:px-10">
          {/* Navegação */}
          <header className="mb-12 flex items-center justify-between gap-6 animate__animated animate__fadeInDown">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 text-zinc-950 text-xl font-black">
                B
              </span>
              <div className="flex flex-col leading-tight">
                <span className="text-sm font-semibold tracking-[0.26em] uppercase text-zinc-300">
                  Barbers Platform
                </span>
                <span className="text-[11px] text-zinc-400">
                  {t("common.subtitle") || "Gestão moderna para barbearias"}
                </span>
              </div>
            </Link>

            <nav className="hidden items-center gap-8 text-sm text-zinc-300 md:flex">
              <a
                href="#funcionalidades"
                className="hover:text-amber-300 transition-colors duration-200"
              >
                {t("nav.features") || "Funcionalidades"}
              </a>
              <a
                href="#precos"
                className="hover:text-amber-300 transition-colors duration-200"
              >
                {t("nav.pricing") || "Preços"}
              </a>
              <a
                href="#testemunhos"
                className="hover:text-amber-300 transition-colors duration-200"
              >
                {t("nav.testimonials") || "Testemunhos"}
              </a>
            </nav>

            <div className="flex items-center gap-3">
              <LanguageSelector
                currentLocale={locale}
                onLocaleChange={(newLocale: LocaleCode) => {
                  changeLocale(newLocale)
                }}
              />
              <Button
                variant="outline"
                onClick={() => router.push("/login")}
                className="hidden rounded-full border-zinc-700/80 bg-transparent px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-300 hover:border-amber-400 hover:text-amber-300 md:inline-flex transition-all duration-300 hover:-translate-y-0.5"
              >
                {t("hero.login") || t("auth.login") || "Entrar"}
              </Button>
              <Button
                onClick={() => router.push("/signup")}
                className="hidden rounded-full bg-amber-400 px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-950 shadow-[0_14px_32px_rgba(250,204,21,0.35)] hover:bg-amber-300 md:inline-flex transition-all duration-300 hover:-translate-y-0.5"
              >
                {t("hero.signup") || t("auth.signup") || "Criar conta"}
              </Button>
            </div>
          </header>

          {/* Texto principal do hero sobre a imagem */}
          <div className="flex flex-1 flex-col justify-center gap-6 animate__animated animate__fadeInUp">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-amber-300">
              {t("hero.tagline") || "Plataforma tudo‑em‑um para barbearias"}
            </p>

            <div className="space-y-4">
              <h1
                className="max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-zinc-50 sm:text-5xl lg:text-6xl"
                dangerouslySetInnerHTML={{
                  __html:
                    t("hero.title")?.replace(
                      "{transform}",
                      `<span class="text-amber-300">${t("hero.transform") || "transforma"}</span>`,
                    ) ||
                    `Agenda, equipa e faturação: <span class="text-amber-300">tudo no mesmo sítio</span> para a tua barbearia.`,
                }}
              />
              <p className="max-w-xl text-sm leading-relaxed text-zinc-200 sm:text-base">
                {t("hero.description") ||
                  "Reduz faltas, enche a agenda e controla os números da tua barbearia com um painel simples e poderoso, acessível em qualquer dispositivo."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Button
                onClick={() => router.push("/signup")}
                className="rounded-full bg-amber-400 px-7 py-2.5 text-xs font-semibold uppercase tracking-[0.22em] text-zinc-950 shadow-[0_18px_40px_rgba(250,204,21,0.45)] transition-transform duration-300 hover:-translate-y-0.5 hover:bg-amber-300"
              >
                {t("hero.cta") || "Experimentar grátis 14 dias"}
              </Button>
              <Button
                variant="outline"
                onClick={() => router.push("/login")}
                className="rounded-full border-zinc-700/80 bg-zinc-950/40 px-7 py-2.5 text-xs font-semibold uppercase tracking-[0.22em] text-zinc-100 backdrop-blur-sm transition-transform duration-300 hover:-translate-y-0.5 hover:border-amber-400 hover:text-amber-300"
              >
                Ver painel em ação
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-6 text-xs text-zinc-300">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-400/20 text-[11px] font-semibold text-amber-300">
                  4.9
                </span>
                <span>Classificação média das barbearias</span>
              </div>
              <span className="hidden h-1 w-1 rounded-full bg-zinc-500 md:inline-block" />
              <span>+500 barbearias ativas em Portugal e PALOP</span>
              <span className="hidden h-1 w-1 rounded-full bg-zinc-500 md:inline-block" />
              <span>Teste grátis, sem cartão de crédito</span>
            </div>
          </div>
        </div>
      </section>

      {/* Secção de Funcionalidades (mais compacta) */}
      <section
        id="funcionalidades"
        className="mx-auto w-full max-w-7xl px-6 py-20 lg:px-10"
      >
        <div className="mb-12 text-center animate__animated animate__fadeInUp">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-amber-300">
            Funcionalidades
          </p>
          <h2 className="text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl lg:text-5xl">
            Tudo o que precisas para{" "}
            <span className="text-amber-300">gerir a tua barbearia</span>
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 animate__animated animate__fadeInUp animate__delay-1s">
          {[
            {
              icon: Calendar,
              title: "Agenda Inteligente",
              description:
                "Calendário visual com gestão de horários, bloqueios e disponibilidade por barbeiro.",
            },
            {
              icon: Users,
              title: "Gestão de Equipa",
              description:
                "Adiciona barbeiros, define permissões e acompanha o desempenho de cada membro.",
            },
            {
              icon: Smartphone,
              title: "Marcações Online",
              description:
                "Os teus clientes marcam diretamente pelo telemóvel, 24/7, sem precisar de telefonar.",
            },
            {
              icon: Bell,
              title: "Lembretes Automáticos",
              description:
                "Notificações por SMS e email para reduzir faltas e melhorar a experiência.",
            },
            {
              icon: BarChart3,
              title: "Relatórios e Analytics",
              description:
                "Dashboard com métricas de receita, clientes, serviços mais vendidos e muito mais.",
            },
            {
              icon: Shield,
              title: "Seguro e Confiável",
              description:
                "Dados protegidos, backups automáticos e conformidade com RGPD.",
            },
          ].map((feature, idx) => (
            <div
              key={idx}
              className="group rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 backdrop-blur-sm transition-all duration-300 hover:border-amber-400/40 hover:bg-zinc-900/60 hover:shadow-[0_20px_50px_rgba(250,204,21,0.1)]"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400/20 to-amber-500/10">
                <feature.icon className="h-6 w-6 text-amber-400" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-zinc-50">
                {feature.title}
              </h3>
              <p className="text-sm leading-relaxed text-zinc-400">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Secção de Preços com valores mais realistas */}
      <section id="precos" className="mx-auto w-full max-w-7xl px-6 py-20 lg:px-10">
        <div className="mb-12 text-center animate__animated animate__fadeInUp">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-amber-300">
            Planos e Preços
          </p>
          <h2 className="text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl lg:text-5xl">
            Escolhe o plano{" "}
            <span className="text-amber-300">perfeito para ti</span>
          </h2>
          <p className="mt-4 text-sm text-zinc-400">
            Todos os planos incluem teste grátis de 14 dias. Sem cartão de
            crédito.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3 animate__animated animate__fadeInUp animate__delay-1s">
          {/* Plano Básico */}
          <div className="group relative rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-6 backdrop-blur-sm transition-all duration-300 hover:border-amber-400/40 hover:bg-zinc-900/80 hover:shadow-[0_20px_50px_rgba(250,204,21,0.15)]">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400/20 to-amber-500/10">
                <Package className="h-6 w-6 text-amber-400" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-zinc-50">Básico</h3>
                <p className="text-xs text-zinc-400">Para 1 a 2 barbeiros</p>
              </div>
            </div>

            <div className="mb-6">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-zinc-50">€29,99</span>
                <span className="text-sm text-zinc-400">/Mês</span>
              </div>
            </div>

            <ul className="mb-8 space-y-3">
              {[
                "Até 2 barbeiros",
                "200 marcações/mês",
                "Agenda e calendário",
                "Lembretes por email",
                "Suporte por email",
              ].map((feature, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span className="text-sm text-zinc-300">{feature}</span>
                </li>
              ))}
            </ul>

            <button
              onClick={() => router.push("/signup")}
              className="relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-amber-400 animate-gradient px-6 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-zinc-950 shadow-[0_8px_24px_rgba(250,204,21,0.4)] transition-all duration-300 hover:shadow-[0_14px_36px_rgba(250,204,21,0.6)] animate-breathe cursor-pointer"
            >
              <span className="relative z-10">Iniciar teste grátis</span>
            </button>
          </div>

          {/* Plano Standard */}
          <div className="group relative rounded-2xl border-2 border-amber-400/60 bg-gradient-to-br from-zinc-900/90 to-zinc-800/60 p-6 backdrop-blur-sm shadow-[0_20px_50px_rgba(250,204,21,0.2)] transition-all duration-300 hover:border-amber-400 hover:shadow-[0_24px_60px_rgba(250,204,21,0.3)]">
            <div className="mb-2 text-center">
              <span className="inline-block rounded-full bg-amber-400/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300">
                Mais Popular
              </span>
            </div>

            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400/30 to-amber-500/20">
                <TrendingUp className="h-6 w-6 text-amber-300" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-zinc-50">Standard</h3>
                <p className="text-xs text-zinc-400">Barbearias com equipa completa</p>
              </div>
            </div>

            <div className="mb-6">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-zinc-50">€79,99</span>
                <span className="text-sm text-zinc-400">/Mês</span>
              </div>
            </div>

            <ul className="mb-8 space-y-3">
              {[
                "Até 10 barbeiros",
                "Marcações ilimitadas",
                "Tudo do plano Básico",
                "Lembretes SMS + Email",
                "Relatórios avançados",
                "Suporte prioritário",
              ].map((feature, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span className="text-sm text-zinc-300">{feature}</span>
                </li>
              ))}
            </ul>

            <button className="relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-amber-400 animate-gradient px-6 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-zinc-950 shadow-[0_8px_24px_rgba(250,204,21,0.5)] transition-all duration-500 hover:shadow-[0_16px_40px_rgba(250,204,21,0.7)] animate-breathe">
              <span className="relative z-10">Iniciar teste grátis</span>
            </button>
          </div>

          {/* Plano Premium */}
          <div className="group relative rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-6 backdrop-blur-sm transition-all duration-300 hover:border-amber-400/40 hover:bg-zinc-900/80 hover:shadow-[0_20px_50px_rgba(250,204,21,0.15)]">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400/20 to-amber-500/10">
                <Sparkles className="h-6 w-6 text-amber-400" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-zinc-50">Premium</h3>
                <p className="text-xs text-zinc-400">Multi‑loja, franchising e equipas grandes</p>
              </div>
            </div>

            <div className="mb-6">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-zinc-50">€149,99</span>
                <span className="text-sm text-zinc-400">/Mês</span>
              </div>
            </div>

            <ul className="mb-8 space-y-3">
              {[
                "Barbeiros ilimitados",
                "Múltiplas localizações",
                "Tudo do plano Standard",
                "API e integrações",
                "Suporte dedicado 24/7",
                "Gestor de conta dedicado",
              ].map((feature, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span className="text-sm text-zinc-300">{feature}</span>
                </li>
              ))}
            </ul>

            <button
              onClick={() => router.push("/signup")}
              className="relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-amber-400 animate-gradient px-6 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-zinc-950 shadow-[0_8px_24px_rgba(250,204,21,0.4)] transition-all duration-300 hover:shadow-[0_14px_36px_rgba(250,204,21,0.6)] animate-breathe cursor-pointer"
            >
              <span className="relative z-10">Iniciar teste grátis</span>
            </button>
          </div>
        </div>
      </section>

      {/* Secção de Testemunhos */}
      <section
        id="testemunhos"
        className="mx-auto w-full max-w-7xl px-6 py-20 lg:px-10"
      >
        <div className="mb-12 text-center animate__animated animate__fadeInUp">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-amber-300">
            Testemunhos
          </p>
          <h2 className="text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl lg:text-5xl">
            O que dizem as{" "}
            <span className="text-amber-300">barbearias</span> que usam a
            plataforma
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3 animate__animated animate__fadeInUp animate__delay-1s">
          {[
            {
              name: "Carlos Mendes",
              role: "Dono da Barbearia Elite",
              content:
                "A plataforma transformou completamente a gestão da nossa barbearia. Agendamentos organizados, clientes satisfeitos e receitas a crescer todos os meses.",
            },
            {
              name: "Ana Silva",
              role: "Gestora da Fade Masters",
              content:
                "O sistema de lembretes reduziu as faltas em 80%. Os relatórios ajudam-nos a tomar decisões baseadas em dados reais. Recomendo vivamente!",
            },
            {
              name: "João Pereira",
              role: "Proprietário da Style Barbers",
              content:
                "Simples de usar, suporte excelente e preço justo. A melhor decisão que tomámos para modernizar a nossa barbearia.",
            },
          ].map((testimonial, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 backdrop-blur-sm transition-all duration-300 hover:border-amber-400/40 hover:bg-zinc-900/60"
            >
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-400/20 text-amber-300 font-semibold">
                  {testimonial.name.charAt(0)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-zinc-50">
                    {testimonial.name}
                  </p>
                  <p className="text-xs text-zinc-400">{testimonial.role}</p>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-zinc-300">
                &ldquo;{testimonial.content}&rdquo;
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Final */}
      <section className="mx-auto w-full max-w-7xl px-6 py-20 lg:px-10">
        <div className="rounded-3xl border border-amber-400/20 bg-gradient-to-br from-zinc-900/80 to-zinc-800/60 p-12 text-center backdrop-blur-sm animate__animated animate__fadeInUp">
          <h2 className="mb-4 text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
            Pronto para{" "}
            <span className="text-amber-300">transformar</span> a tua barbearia?
          </h2>
          <p className="mb-8 text-sm text-zinc-400 sm:text-base">
            Junta-te a mais de 500 barbearias que já confiam na nossa
            plataforma. Teste grátis de 14 dias, sem compromisso.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Button
              onClick={() => router.push("/signup")}
              className="rounded-full bg-amber-400 px-8 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-zinc-950 shadow-[0_18px_40px_rgba(250,204,21,0.45)] transition-transform duration-300 hover:-translate-y-0.5 hover:bg-amber-300"
            >
              Criar conta grátis
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push("/login")}
              className="rounded-full border-zinc-700/80 bg-transparent px-8 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-zinc-100 transition-transform duration-300 hover:-translate-y-0.5 hover:border-amber-400 hover:text-amber-300"
            >
              Iniciar sessão
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mx-auto w-full max-w-7xl border-t border-zinc-800/80 px-6 py-12 lg:px-10">
        <div className="grid gap-8 md:grid-cols-4">
          <div>
            <div className="mb-4 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-zinc-950 text-lg font-black">
                B
              </span>
              <span className="text-sm font-semibold tracking-[0.2em] uppercase text-zinc-400">
                Barbers Platform
              </span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-500">
              A plataforma de gestão completa para barbearias modernas.
            </p>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-[0.15em] text-zinc-300">
              Produto
            </h3>
            <ul className="space-y-2 text-xs text-zinc-400">
              <li>
                <a
                  href="#funcionalidades"
                  className="hover:text-amber-300 transition-colors duration-200"
                >
                  Funcionalidades
                </a>
              </li>
              <li>
                <a
                  href="#precos"
                  className="hover:text-amber-300 transition-colors duration-200"
                >
                  Preços
                </a>
              </li>
              <li>
                <a
                  href="#como-funciona"
                  className="hover:text-amber-300 transition-colors duration-200"
                >
                  Como funciona
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-[0.15em] text-zinc-300">
              Empresa
            </h3>
            <ul className="space-y-2 text-xs text-zinc-400">
              <li>
                <a href="#" className="hover:text-amber-300 transition-colors duration-200">
                  Sobre nós
                </a>
              </li>
              <li>
                <a href="#" className="hover:text-amber-300 transition-colors duration-200">
                  Blog
                </a>
              </li>
              <li>
                <a href="#" className="hover:text-amber-300 transition-colors duration-200">
                  Carreiras
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-[0.15em] text-zinc-300">
              Suporte
            </h3>
            <ul className="space-y-2 text-xs text-zinc-400">
              <li>
                <a href="#" className="hover:text-amber-300 transition-colors duration-200">
                  Centro de ajuda
                </a>
              </li>
              <li>
                <a href="#" className="hover:text-amber-300 transition-colors duration-200">
                  Contactos
                </a>
              </li>
              <li>
                <a href="#" className="hover:text-amber-300 transition-colors duration-200">
                  Privacidade
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-zinc-800/80 pt-8 text-center text-xs text-zinc-500">
          <p>© 2024 Barbers Platform. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  )
}
