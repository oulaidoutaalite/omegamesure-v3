'use client'

import { useTranslations } from 'next-intl'

import { Container } from '@/components/public/Container'

/**
 * Ecran affiche pendant qu'une page du site arrive.
 *
 * ⚠️ Son absence faisait paraitre la navigation lente : au clic, RIEN ne bougeait
 * tant que la page suivante n'etait pas entierement recue, si bien qu'on croyait
 * le clic perdu. Il a aussi un effet moins visible : le prechargement automatique
 * de `<Link>` s'arrete a la frontiere du `loading` le plus proche. Sans ce
 * fichier, Next n'avait rien d'utile a precharger ; avec lui, en-tete, pied de
 * page et squelette sont deja la au moment du clic.
 *
 * Composant client, et non serveur : il n'a pas de `params`, et
 * `useTranslations` lit les messages deja fournis par le layout de locale, sans
 * nouvelle requete ni risque d'echec sur la resolution de la langue.
 *
 * La forme imite une page du catalogue — bandeau sombre, rangee de filtres,
 * grille de cartes — pour que l'arrivee du vrai contenu ne fasse pas sauter la
 * mise en page.
 */
export default function Loading() {
  const t = useTranslations('common')

  return (
    <div role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">{t('loading')}</span>

      <section className="bande-sombre">
        <Container>
          <div className="py-10 sm:py-14">
            <div className="h-3 w-32 rounded bg-white/15 motion-safe:animate-pulse" />
            <div className="mt-4 h-8 w-2/3 max-w-md rounded bg-white/20 motion-safe:animate-pulse sm:h-10" />
            <div className="mt-4 h-4 w-full max-w-xl rounded bg-white/10 motion-safe:animate-pulse" />
          </div>
        </Container>
      </section>

      <section className="border-b border-border py-4">
        <Container>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-8 w-28 rounded-full bg-ink-100 motion-safe:animate-pulse" />
            ))}
          </div>
        </Container>
      </section>

      <section className="py-8">
        <Container>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="overflow-hidden rounded-lg border border-border bg-card">
                <div className="aspect-square bg-ink-50 motion-safe:animate-pulse" />
                <div className="space-y-2 p-4">
                  <div className="h-3 w-1/3 rounded bg-ink-100 motion-safe:animate-pulse" />
                  <div className="h-4 w-4/5 rounded bg-ink-100 motion-safe:animate-pulse" />
                  <div className="h-3 w-1/2 rounded bg-ink-100 motion-safe:animate-pulse" />
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </div>
  )
}
