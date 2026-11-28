import { IconArrowRight, IconPhoto } from '@tabler/icons-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'

import { AddToQuoteButton } from '@/components/public/cart/AddToQuoteButton'
import { ProductImage } from '@/components/public/ProductImage'
import { type ProductCardData } from '@/components/public/ProductCard'
import { defaultLocale, type Locale } from '@/i18n'
import { type ResumeSpecs } from '@/lib/spec-resume'

export type ProductRowData = ProductCardData & { resume: ResumeSpecs }

// ⚠️ En arabe, une suite purement chiffree (« 110 ; 120 ; 200 ») doit etre
// isolee en LTR, sinon l'algorithme bidi la fait lire de droite a gauche et
// l'ordre ne correspond plus a celui des modeles. Une valeur qui contient de
// l'arabe (traduite par le glossaire) garde au contraire le sens de la page.
const ARABE = new RegExp(`[${String.fromCharCode(0x0600)}-${String.fromCharCode(0x06ff)}]`)
const sens = (texte: string) => (ARABE.test(texte) ? 'auto' : 'ltr')

function withLocale(path: string, locale: Locale): string {
  if (locale === defaultLocale) return path
  return `/${locale}${path}`
}

/**
 * Un produit en LIGNE, sur le modele de scitekglobal.com : photo a gauche,
 * puis nom, modeles, caracteristiques chiffrees et bouton de devis.
 *
 * Remplace la grille de cartes dans les pages de categorie : une carte ne
 * montrait que le nom et la marque, il fallait ouvrir chaque fiche pour savoir
 * si l'appareil convenait. Ici les gammes, capacites et precisions se lisent
 * d'un produit a l'autre sans quitter la liste.
 *
 * ⚠️ Pas un seul `<Link>` englobant comme `ProductCard` : la ligne contient un
 * bouton (« Ajouter au devis »), et un bouton dans un lien est du HTML
 * invalide. Le lien est porte par la photo et par le titre.
 */
export async function ProductRow({ data, locale }: { data: ProductRowData; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'product' })
  const tCommon = await getTranslations({ locale, namespace: 'common' })
  const href = withLocale(`/produits/${data.slug}`, locale)

  // Les modeles lus dans le tableau priment : le champ `model` n'en garde
  // souvent qu'un seul alors que la fiche en couvre plusieurs.
  const modeles = data.resume.modeles.length > 1 ? data.resume.modeles : data.model ? [data.model] : data.resume.modeles
  const visibles = modeles.length > 8 ? [...modeles.slice(0, 8), '…'] : modeles

  return (
    <article className="group grid gap-4 border border-border bg-card p-3 transition hover:border-cta/40 hover:shadow-card sm:grid-cols-[170px_1fr] sm:p-4">
      {/* Sur telephone la photo garde une taille de vignette : en pleine largeur
          elle repoussait le nom et les caracteristiques sous l'ecran. */}
      <Link href={href} className="relative mx-auto block aspect-square w-full max-w-[160px] overflow-hidden bg-white sm:max-w-none" tabIndex={-1} aria-hidden>
        {data.imageUrl ? (
          <ProductImage
            src={data.imageUrl}
            alt=""
            fill
            sizes="(min-width: 640px) 170px, 160px"
            className="object-contain p-2 transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full w-full place-items-center text-muted-foreground">
            <IconPhoto size={36} />
          </div>
        )}
      </Link>

      <div className="flex min-w-0 flex-col">
        {data.brand && (
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{data.brand}</p>
        )}
        <h3 className="text-base font-semibold leading-tight">
          <Link href={href} className="transition hover:text-cta">{data.name}</Link>
        </h3>
        {visibles.length > 0 && (
          <p className="mt-0.5 text-[13px] leading-snug text-foreground/80">
            <span className="text-muted-foreground">{t('modelLabel')} : </span>
            {/* Toute la liste en LTR, comme les valeurs chiffrees en dessous :
                sinon, en arabe, les modeles se liraient de droite a gauche et
                les capacites de gauche a droite, sans correspondance.
                Chaque reference reste d'un seul tenant : « BA-IT2204 » ne doit
                pas se couper a son tiret en fin de ligne. */}
            <bdi dir="ltr">
              {visibles.map((m, i) => (
                <span key={i}>
                  {i > 0 && ' ; '}
                  <span className="whitespace-nowrap">{m}</span>
                </span>
              ))}
            </bdi>
          </p>
        )}

        {data.resume.lignes.length > 0 ? (
          <dl className="mt-1.5 text-[13px] leading-snug">
            {data.resume.lignes.map((l, i) => (
              <div key={i} className="line-clamp-2">
                <dt className="inline text-muted-foreground">{l.label} : </dt>
                <dd className="inline text-foreground/90"><bdi dir={sens(l.valeur)}>{l.valeur}</bdi></dd>
              </div>
            ))}
          </dl>
        ) : data.shortDescription ? (
          <p className="mt-1.5 line-clamp-3 text-[13px] leading-snug text-muted-foreground">{data.shortDescription}</p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-2.5">
          <AddToQuoteButton
            className="px-4 py-1.5"
            item={{ slug: data.slug, name: data.name, brand: data.brand, image: data.imageUrl }}
          />
          <Link
            href={href}
            className="inline-flex items-center gap-1 text-sm font-medium text-ink transition hover:text-cta"
          >
            {tCommon('details')} <IconArrowRight size={14} className="rtl:rotate-180" />
          </Link>
          {data.price !== null && (
            <span className="ms-auto text-sm font-semibold text-ink">
              {data.price.toLocaleString(locale === 'ar' ? 'ar-MA' : locale === 'en' ? 'en-US' : 'fr-FR')} {data.currency}
            </span>
          )}
        </div>
      </div>
    </article>
  )
}
