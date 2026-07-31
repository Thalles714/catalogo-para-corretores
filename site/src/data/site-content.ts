/**
 * Public marketing copy — edit here, not across components.
 * Contact/identity: @/data/contact
 * @see docs/CONTENT-PENDING.md
 */

import { contact } from "@/data/contact";

export const siteContent = {
  brandPublicName: contact.brandName,

  contact,
  professional: {
    name: contact.professionalName,
    creci: contact.creci,
    areaServed: contact.areaServed,
  },
  social: {
    instagramHandle: contact.instagramHandle,
    instagramUrl: contact.instagramUrl,
  },
  seo: {
    home: {
      title: "Imóveis Rurais no Piauí | Corretor Exemplo",
      description:
        "Fazendas, sítios, chácaras, áreas rurais e máquinas agrícolas no Piauí. Fale diretamente com Corretor Exemplo, CRECI 0000/UF — Demonstração.",
    },
    machines: {
      title: "Máquinas agrícolas no Piauí | Imóveis Rurais PI",
      description:
        "Tratores, implementos e equipamentos agrícolas anunciados no Piauí. Consulte os detalhes e fale diretamente pelo WhatsApp.",
    },
    rural: {
      title: "Fazendas e sítios no Piauí | Corretor Exemplo",
      description:
        "Encontre fazendas, sítios, chácaras e áreas rurais no Piauí. Atendimento direto com Corretor Exemplo, CRECI 0000/UF — Demonstração.",
    },
  },

  cta: {
    /** Header / primary short label */
    whatsapp: "WhatsApp",
    /** Compact mobile header */
    whatsappShort: "WhatsApp",
    /** Topbar commercial CTA → rural catalog */
    viewProperties: "Ver imóveis",
  },

  home: {
    hero: {
      eyebrow: "Corretor Exemplo · CRECI 0000/UF — Demonstração",
      /** Desktop meta (right of eyebrow) — Part 2.3D light editorial hero. */
      metaAside: {
        line1: "Imóveis rurais no Piauí",
        line2: "Atendimento direto pelo WhatsApp",
      },
      /** Accessible full title (also used when displayLines are joined). */
      title: "Imóveis rurais e oportunidades para o campo.",
      /** Display composition lines — locked; no orphan words. */
      displayLines: [
        "Imóveis rurais",
        "e oportunidades",
        "para o campo.",
      ] as const,
      /** ≤320px alternate lock — still no isolated words. */
      displayLinesCompact: [
        "Imóveis rurais",
        "e oportunidades para",
        "o campo.",
      ] as const,
      description:
        "Encontre fazendas, sítios, chácaras e máquinas agrícolas no Piauí, com atendimento direto pelo WhatsApp.",
      /** Lower hero band — concludes composition (not a third traditional CTA column). */
      bandDescription:
        "Fazendas, sítios, chácaras, áreas rurais e máquinas agrícolas no Piauí, com atendimento direto de Corretor Exemplo.",
      bandCta: {
        href: "#catalogo",
        label: "Explorar o catálogo",
      },
      ctaPrimary: {
        href: "/fazendas-sitios",
        label: "Ver fazendas e sítios",
      },
      ctaSecondary: {
        href: "/maquinas",
        label: "Ver máquinas agrícolas",
      },
    },
    catalogIndex: {
      eyebrow: "Catálogo",
      title: "O que você procura?",
      description:
        "Escolha uma categoria para ver as oportunidades disponíveis.",
    },
    segments: {
      title: "Escolha o caminho",
      description:
        "Dois catálogos claros — patrimônio rural e equipamentos agrícolas.",
      rural: {
        title: "Fazendas e sítios",
        description:
          "Fazendas, sítios, chácaras e áreas rurais anunciadas no Piauí.",
        href: "/fazendas-sitios",
        bullets: [
          "Fazendas",
          "Sítios",
          "Chácaras",
          "Áreas rurais",
        ] as const,
      },
      machine: {
        title: "Máquinas agrícolas",
        description:
          "Tratores, implementos e equipamentos para atividades no campo.",
        href: "/maquinas",
        bullets: ["Tratores", "Implementos", "Equipamentos"] as const,
      },
    },
    featuredUnified: {
      title: "Oportunidades em destaque",
      description:
        "Seleção do catálogo — imóveis rurais e máquinas agrícolas para contato direto.",
      ruralTitle: "Imóveis rurais",
      ruralDescription: "Imóveis rurais publicados e disponíveis para contato.",
      machinesTitle: "Máquinas agrícolas",
      machinesDescription:
        "Seleção de equipamentos publicados e disponíveis.",
      viewAllRural: "Ver todos os imóveis",
      viewAllMachines: "Ver todas as máquinas",
    },
    featuredRural: {
      title: "Fazendas e sítios em destaque",
      description: "Imóveis rurais publicados e disponíveis para contato.",
      emptyTitle: "Nenhum imóvel em destaque no momento",
      emptyDescription: "Explore o catálogo de fazendas e sítios.",
      emptyCta: "Ver catálogo de imóveis",
    },
    featuredMachines: {
      title: "Máquinas em destaque",
      description: "Seleção de equipamentos publicados e disponíveis.",
      emptyTitle: "Nenhuma máquina em destaque no momento",
      emptyDescription: "Veja o catálogo completo de máquinas agrícolas.",
      emptyCta: "Ver catálogo de máquinas",
    },
    trust: {
      eyebrow: "Confiança",
      headline: "Contato direto para encontrar a oportunidade certa.",
      body: "Atendimento humano, identificação profissional e conversa pelo WhatsApp — sem intermediários desnecessários.",
      facts: [
        {
          value: contact.professionalName,
          label: "Atendimento direto",
        },
        {
          value: contact.creci,
          label: "Registro profissional informado",
        },
        {
          value: contact.areaServed,
          label: "Área de atuação",
        },
      ] as const,
    },
    about: {
      title: "Sobre Corretor Exemplo",
      body: "Corretor Exemplo divulga e intermedia imóveis rurais no Piauí, com atendimento direto a quem busca fazendas, sítios, chácaras ou máquinas agrícolas.",
      bodySecondary:
        "No catálogo você consulta as informações principais de cada anúncio e inicia a conversa pelo WhatsApp quando quiser.",
    },
    finalCta: {
      title: "Procurando uma propriedade rural no Piauí?",
      description:
        "Fale com Corretor Exemplo e conte o tipo de imóvel, localização e área que você procura.",
      button: "WhatsApp",
    },
  },

  catalogs: {
    machines: {
      title: "Máquinas agrícolas",
      description:
        "Tratores, implementos e equipamentos publicados no catálogo.",
    },
    rural: {
      title: "Fazendas e sítios",
      description:
        "Imóveis rurais publicados — fazendas, sítios e chácaras no Piauí.",
    },
  },

  whatsapp: {
    home: "Olá! Encontrei o catálogo e gostaria de receber mais informações.",
    contact:
      "Olá! Estou procurando uma propriedade rural no Piauí e gostaria de conversar.",
    machineListing: (title: string) =>
      `Olá! Tenho interesse na máquina "${title}" anunciada no site. Pode me enviar mais informações?`,
    ruralListing: (title: string) =>
      `Olá! Tenho interesse no imóvel "${title}" anunciado no site. Pode me enviar mais informações?`,
    soldListing: (title: string) =>
      `Olá! Vi o anúncio "${title}" e gostaria de conhecer opções semelhantes.`,
    machineDetailCta: "WhatsApp",
    ruralDetailCta: "WhatsApp",
  },

  footer: {
    blurb:
      "Catálogo de imóveis rurais e máquinas agrícolas no Piauí, com atendimento direto pelo WhatsApp.",
    rights: "Todos os direitos reservados.",
    portfolioDisclaimer:
      "Projeto demonstrativo para portfólio. Os nomes, contatos, registros, anúncios e valores apresentados são fictícios.",
  },
} as const;
