import { IconChevronDown } from '@tabler/icons-react'
import Link from 'next/link'

import { cn } from '@/lib/utils'

export type SidebarLeaf = { slug: string; name: string; href: string }
export type SidebarTop = SidebarLeaf & { enfants: SidebarLeaf[] }
export type SidebarCategory = { slug: string; name: string; tops: SidebarTop[] }

/**
 * L'arborescence « Categories de produits », sur le modele de scitekglobal.com :
 * toutes les familles du site, celle de la page ouverte, les autres repliees ;
 * dans la famille, les rubriques a chevron se deplient sur leurs types.
 *
 * ⚠️ `<details>` natif et non un accordeon en JavaScript : le menu marche avant
 * meme le chargement des scripts, au clavier, et sans etat a synchroniser avec
 * la page selectionnee — l'attribut `open` est pose cote serveur.
 *
 * ⚠️ `prefetch={false}` sur les liens : la famille ouverte en affiche jusqu'a
 * une trentaine d'un coup. Next les prechargerait tous a l'affichage, soit
 * autant de requetes vers un serveur de 1 Go pour des pages que personne
 * n'ouvrira ; l'ecran de chargement donne deja la reponse immediate au clic.
 */
export function CategorySidebar({
  arbre, categorieActive, feuilleActive, rubriqueActive,
}: {
  arbre: SidebarCategory[]
  categorieActive: string
  feuilleActive?: string
  rubriqueActive?: string
}) {
  return (
    <ul className="border border-border bg-card">
      {arbre.map((cat) => {
        const ouverte = cat.slug === categorieActive
        return (
          <li key={cat.slug} className="border-b border-border last:border-0">
            <details open={ouverte} className="group/cat">
              <summary
                className={cn(
                  'flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-1.5 text-[13px] font-semibold transition hover:text-cta [&::-webkit-details-marker]:hidden',
                  ouverte ? 'text-cta' : 'text-foreground/85',
                )}
              >
                {cat.name}
                <IconChevronDown size={16} className="shrink-0 text-ink-400 transition group-open/cat:rotate-180" />
              </summary>

              {cat.tops.length > 0 && (
                <ul className="border-t border-border py-0.5">
                  {cat.tops.map((tp) =>
                    tp.enfants.length ? (
                      <li key={tp.slug}>
                        <details open={ouverte && tp.slug === rubriqueActive} className="group/top">
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-0.5 pe-3 ps-5 text-[13px] font-medium text-foreground/80 transition hover:text-cta [&::-webkit-details-marker]:hidden">
                            {tp.name}
                            <IconChevronDown size={14} className="shrink-0 text-ink-400 transition group-open/top:rotate-180" />
                          </summary>
                          <ul className="pb-1">
                            {tp.enfants.map((f) => (
                              <li key={f.slug}>
                                <Lien feuille={f} active={ouverte && f.slug === feuilleActive} retrait="ps-7" />
                              </li>
                            ))}
                          </ul>
                        </details>
                      </li>
                    ) : (
                      <li key={tp.slug}>
                        <Lien feuille={tp} active={ouverte && tp.slug === feuilleActive} retrait="ps-4" />
                      </li>
                    ),
                  )}
                </ul>
              )}
            </details>
          </li>
        )
      })}
    </ul>
  )
}

function Lien({ feuille, active, retrait }: { feuille: SidebarLeaf; active: boolean; retrait: string }) {
  return (
    <Link
      href={feuille.href}
      prefetch={false}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-start gap-1.5 py-0.5 pe-3 text-[12.5px] leading-snug transition',
        retrait,
        active ? 'font-semibold text-cta' : 'text-foreground/75 hover:text-cta',
      )}
    >
      {/* Puce dans le flux et non en `::before` positionne : elle suit ainsi
          le debut de ligne, a droite en arabe, sans calcul de decalage. */}
      <span aria-hidden className="mt-[0.4rem] h-1 w-1 shrink-0 rounded-full bg-current opacity-50" />
      {feuille.name}
    </Link>
  )
}
