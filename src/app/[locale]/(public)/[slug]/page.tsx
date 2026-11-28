import { IconChevronDown, IconCircleCheck } from '@tabler/icons-react'
import { type Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { CategorySidebar, type SidebarCategory } from '@/components/public/CategorySidebar'
import { ColumnConfigurator } from '@/components/public/ColumnConfigurator'
import { Container } from '@/components/public/Container'
import { JsonLd } from '@/components/public/JsonLd'
import { ProductRow, type ProductRowData } from '@/components/public/ProductRow'
import { SearchBar } from '@/components/public/SearchBar'
import { Button } from '@/components/ui/button'
import { defaultLocale, type Locale } from '@/i18n'
import { db } from '@/lib/db'
import { pickLocaleField, type TranslationsJson } from '@/lib/i18n-helpers'
import { resumeSpecs } from '@/lib/spec-resume'
import { breadcrumbSchema, graph, itemListSchema } from '@/lib/schema-org'
import { buildAlternates, buildSocial } from '@/lib/seo'

// Meme raison que pour l'accueil : la base est a Francfort, le serveur a New
// York. Une page de categorie est identique pour tous les visiteurs, elle n'a
// aucune raison d'etre recalculee a chaque appel. Voir le commentaire detaille
// dans la page d'accueil.
export const revalidate = 300

type ImageJson = { url: string; alt?: string; isPrimary?: boolean }

function withLocale(path: string, locale: Locale): string {
  if (locale === defaultLocale) return path
  if (path === '/') return `/${locale}`
  return `/${locale}${path}`
}

export async function generateMetadata({
  params,
}: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params
  const cat = await db.category.findUnique({
    where: { slug },
    select: { name: true, description: true, metaTitle: true, metaDescription: true, translations: true },
  })
  if (!cat) return { title: 'Introuvable' }
  const tr = cat.translations as TranslationsJson
  // ⚠️ pickLocaleField renvoie sa valeur par défaut quand le champ demandé n'est pas traduit.
  // Lui passer `metaTitle ?? name` en défaut renverrait donc le nom FRANÇAIS sur /en/ et /ar/
  // (aucune catégorie n'a de metaTitle) et court-circuiterait le repli sur le nom traduit.
  const title =
    pickLocaleField(cat.metaTitle, tr, 'metaTitle', locale)
    ?? pickLocaleField(cat.name, tr, 'name', locale)
    ?? ''
  const description =
    pickLocaleField(cat.metaDescription, tr, 'metaDescription', locale)
    ?? pickLocaleField(cat.description, tr, 'description', locale)
    ?? undefined
  return {
    title,
    description,
    alternates: await buildAlternates(`/${slug}`, locale),
    ...(await buildSocial({ path: `/${slug}`, locale, title, description })),
  }
}

// Ces categories proposent des PRESTATIONS ou un configurateur, pas un catalogue fige :
// leurs sous-categories sont volontairement sans produit et doivent rester selectionnables,
// sinon la structure de l'offre n'apparait nulle part sur le site.
const QUOTE_ONLY = ['consommables', 'colonnes-chromatographie', 'metrologie', 'qualification-validation', 'consulting']

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale; slug: string }>
  searchParams: Promise<{ sub?: string }>
}) {
  const { locale, slug } = await params
  const { sub: subParam } = await searchParams
  setRequestLocale(locale)

  // ⚠️ L'arbre de TOUT le catalogue (10 familles, ~370 sous-categories) en une
  // requete, avec le seul NOMBRE de produits de chaque sous-categorie : il sert
  // au menu lateral et au choix de la sous-categorie ouverte. Les produits eux-
  // memes ne sont lus qu'ensuite, et pour la seule sous-categorie affichee —
  // l'ancienne page chargeait tous ceux de la famille (plus d'un millier pour
  // « Instruments de mesure ») pour n'en montrer qu'une pastille.
  const [familles, sansSousCat, t, tCta, tCommon] = await Promise.all([
    db.category.findMany({
      where: { isPublished: true },
      orderBy: { order: 'asc' },
      select: {
        id: true, slug: true, name: true, description: true, color: true, translations: true,
        subCategories: {
          where: { isPublished: true },
          orderBy: { order: 'asc' },
          select: {
            id: true, slug: true, name: true, parentId: true, translations: true,
            _count: { select: { products: { where: { isPublished: true } } } },
          },
        },
      },
    }),
    db.product.groupBy({
      by: ['categoryId'],
      where: { isPublished: true, subCategoryId: null },
      _count: { _all: true },
    }),
    getTranslations({ locale, namespace: 'category' }),
    getTranslations({ locale, namespace: 'cta' }),
    getTranslations({ locale, namespace: 'breadcrumb' }),
  ])
  const category = familles.find((f) => f.slug === slug)
  if (!category) notFound()

  const catTr = category.translations as TranslationsJson
  const catName = pickLocaleField(category.name, catTr, 'name', locale)
  const catDesc = pickLocaleField(category.description, catTr, 'description', locale)

  // ── Arbre d'une famille : rubriques (parentId === null) puis types ─────────
  // Les feuilles portent les produits ; une rubrique a enfants les regroupe.
  // Memes regles que l'ancienne rangee de pastilles : un type vide disparait,
  // sauf dans les familles de prestations.
  type Leaf = { id: string | null; slug: string; name: string; count: number }
  type Top = Leaf & { children: Leaf[] }
  const construire = (f: (typeof familles)[number]): Top[] => {
    const subs = f.subCategories.map((s) => ({
      id: s.id, slug: s.slug, parentId: s.parentId,
      name: pickLocaleField(s.name, s.translations as TranslationsJson, 'name', locale),
      count: s._count.products,
    }))
    const quoteOnly = QUOTE_ONLY.includes(f.slug)
    const tops: Top[] = []
    for (const s of subs.filter((x) => !x.parentId)) {
      const kids = subs.filter((k) => k.parentId === s.id && k.count > 0)
        .map((k) => ({ id: k.id, slug: k.slug, name: k.name, count: k.count }))
      if (kids.length) {
        tops.push({ id: s.id, slug: s.slug, name: s.name, count: kids.reduce((n, k) => n + k.count, 0), children: kids })
      } else if (s.count || quoteOnly) {
        tops.push({ id: s.id, slug: s.slug, name: s.name, count: s.count, children: [] })
      }
    }
    const orphelins = sansSousCat.find((g) => g.categoryId === f.id)?._count._all ?? 0
    if (orphelins) tops.push({ id: null, slug: 'autres', name: t('autresBadge'), count: orphelins, children: [] })
    return tops
  }

  const tops = construire(category)
  const allLeaves: Leaf[] = tops.flatMap((tp) => (tp.children.length ? tp.children : [tp]))
  // Sans ?sub=, on ouvre sur la premiere sous-categorie QUI A des produits : sinon une categorie
  // bien fournie peut s'ouvrir sur une feuille vide et afficher « aucun produit ».
  const selected =
    allLeaves.find((g) => g.slug === subParam) ??
    allLeaves.find((g) => g.count > 0) ??
    allLeaves[0]
  const activeTop =
    tops.find((tp) => tp.children.some((k) => k.slug === selected?.slug)) ??
    tops.find((tp) => tp.slug === selected?.slug)

  const href = (famille: string, feuille: string) => `${withLocale(`/${famille}`, locale)}?sub=${feuille}`
  const arbre: SidebarCategory[] = familles
    .map((f) => ({
      slug: f.slug,
      name: pickLocaleField(f.name, f.translations as TranslationsJson, 'name', locale),
      tops: construire(f).map((tp) => ({
        slug: tp.slug,
        name: tp.name,
        href: href(f.slug, tp.slug),
        enfants: tp.children.map((k) => ({ slug: k.slug, name: k.name, href: href(f.slug, k.slug) })),
      })),
    }))
    .filter((f) => f.tops.length > 0 || f.slug === category.slug)

  const rows = selected && selected.count > 0
    ? await db.product.findMany({
        where: selected.id
          ? { subCategoryId: selected.id, isPublished: true }
          : { categoryId: category.id, subCategoryId: null, isPublished: true },
        orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
        select: {
          name: true, slug: true, shortDescription: true, brand: true, model: true,
          price: true, currency: true, images: true, translations: true, specs: true,
        },
      })
    : []
  const products: ProductRowData[] = rows.map((p) => {
    const imgs = Array.isArray(p.images) ? (p.images as unknown as ImageJson[]) : []
    const primary = imgs.find((i) => i.isPrimary) ?? imgs[0]
    const ptr = p.translations as TranslationsJson
    return {
      slug: p.slug,
      name:             pickLocaleField(p.name,             ptr, 'name',             locale),
      shortDescription: pickLocaleField(p.shortDescription, ptr, 'shortDescription', locale),
      brand: p.brand,
      model: p.model,
      price: p.price ? Number(p.price) : null,
      currency: p.currency,
      imageUrl: primary?.url ?? null,
      resume: resumeSpecs(p.specs, locale),
    }
  })

  // Colonnes chromatographie = configurateur (le client decrit sa colonne) au lieu d'un catalogue fige.
  const isColumnConfigurator = category.slug === 'colonnes-chromatographie' && selected?.slug === 'colonnes-chromato'
  const isMetrologie = category.slug === 'metrologie'

  // Metrologie, Qualification & validation, Consulting sont des familles de SERVICES :
  // elles n'auront jamais de produit. Leur afficher « aucun produit publie pour le
  // moment » les fait passer pour des rubriques inachevees alors que la page porte
  // deja sa description et ses sous-categories. On garde l'appel au devis, qui est
  // justement le chemin de conversion d'une prestation, et on retire le message.
  const totalProduits = allLeaves.reduce((n, g) => n + g.count, 0)
  const isServiceCategory = totalProduits === 0 && !isColumnConfigurator

  // Donnees structurees : fil d'Ariane + liste des produits reellement affiches.
  const ld = graph(
    await breadcrumbSchema(locale, [
      { name: tCommon('home'), path: '/' },
      { name: catName, path: `/${category.slug}` },
    ]),
    products.length
      ? await itemListSchema(locale, products.map((x) => ({ name: x.name, slug: x.slug })))
      : null,
  )

  const menu = (
    <CategorySidebar
      arbre={arbre}
      categorieActive={category.slug}
      feuilleActive={selected?.slug}
      rubriqueActive={activeTop?.slug}
    />
  )

  return (
    <>
      <JsonLd data={ld} />
      {/* ── Bandeau de categorie ──────────────────────────────────────────
          Marine, comme l'accueil et le pied de page : la teinte propre a chaque
          categorie servait de lavis a 6 % sur fond blanc — invisible a l'ecran,
          et le bandeau ne se distinguait pas du reste de la page.
          ⚠️ Volontairement BAS : depuis le menu lateral, c'est la liste des
          produits qui compte. Un bandeau de 260 px la repoussait sous la ligne
          de flottaison sur un ecran portable. */}
      <section className="bande-sombre">
        <Container>
          <div className="py-3">
            <nav className="mb-1 text-[11px] text-white/50">
              <Link href={withLocale('/', locale)} className="transition hover:text-white">{tCommon('home')}</Link>
              <span className="mx-1.5">/</span>
              <span className="text-white/80">{catName}</span>
            </nav>
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
              <div className="min-w-0">
                <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">{catName}</h1>
                {/* Une seule ligne : le texte entier reste dans la page (referencement)
                    et s'affiche au survol. */}
                {catDesc && <p title={catDesc} className="mt-0.5 line-clamp-1 max-w-3xl text-[13px] text-white/65">{catDesc}</p>}
              </div>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="shrink-0 border-white/30 bg-transparent uppercase tracking-wide text-white hover:bg-white hover:text-ink"
              >
                <Link href={withLocale('/devis', locale)}>{tCta('requestQuote')}</Link>
              </Button>
            </div>
            {isMetrologie && (
              <div className="mt-2 inline-flex items-start gap-2.5 border border-white/20 bg-white/5 px-3 py-1.5 text-[13px] text-white/80">
                <IconCircleCheck size={16} className="mt-0.5 shrink-0 text-cta-400" />
                <span dangerouslySetInnerHTML={{ __html: t.raw('metrologyNotice') }} />
              </div>
            )}
          </div>
        </Container>
      </section>

      {/* ── Menu lateral + liste, sur le modele de scitekglobal.com ─────────
          ⚠️ Le menu est rendu DEUX fois : replie sous un `<details>` sur mobile,
          dans la colonne de gauche a partir de `lg`. Un seul `<details>` ne peut
          pas etre ferme sur telephone et ouvert sur ordinateur — son contenu
          replie echappe au CSS. L'arbre ne pese que quelques Ko. */}
      <section className="py-8">
        <Container>
          <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
            <aside className="hidden lg:block">
              <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto">
                <SearchBar className="mb-4 bg-card" />
                <h2 className="bg-cta px-5 py-4 text-lg font-bold text-white">{t('sidebarTitle')}</h2>
                {menu}
              </div>
            </aside>

            <details className="group/menu border border-border bg-card lg:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-cta px-5 py-3.5 font-semibold text-white [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 truncate">
                  {t('sidebarTitle')}
                  {selected && <span className="font-normal text-white/80"> · {selected.name}</span>}
                </span>
                <IconChevronDown size={18} className="shrink-0 transition group-open/menu:rotate-180" />
              </summary>
              {menu}
            </details>

            <div className="min-w-0">
              <header className="mb-5 flex flex-wrap items-end justify-between gap-2 border-b border-border pb-4">
                <div>
                  {activeTop && activeTop.slug !== selected?.slug && (
                    <p className="text-xs font-semibold uppercase tracking-widest text-ink">{activeTop.name}</p>
                  )}
                  <h2 className="mt-1 text-2xl font-bold tracking-tight">{selected ? selected.name : t('productsHeading')}</h2>
                </div>
                {!isColumnConfigurator && products.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {products.length > 1 ? t('shown', { n: products.length }) : t('shownOne', { n: products.length })}
                  </p>
                )}
              </header>

              {isColumnConfigurator ? (
                <ColumnConfigurator />
              ) : products.length === 0 ? (
                <div className="rounded-sm border border-dashed border-border bg-muted/30 p-12 text-center">
                  <p className="text-sm text-muted-foreground">{isServiceCategory ? t('serviceOnQuote') : t('noProducts')}</p>
                  <Button asChild className="mt-4" variant="outline">
                    <Link href={withLocale('/devis', locale)}>{t('noProductsCta')}</Link>
                  </Button>
                </div>
              ) : (
                <ul className="space-y-5">
                  {products.map((p) => (
                    <li key={p.slug}><ProductRow data={p} locale={locale} /></li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Container>
      </section>
    </>
  )
}
