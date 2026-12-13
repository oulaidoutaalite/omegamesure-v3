import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./src/i18n.ts')

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  // ⚠️ Necessaire pour sortir de Vercel. En `standalone`, Next ecrit dans
  // `.next/standalone` un serveur autonome avec SES SEULES dependances : l'image
  // Docker tombe de ~1,2 Go (tout `node_modules`) a ~200 Mo, et demarre par
  // `node server.js` sans `next start` ni npm.
  // Les fichiers `public/` et `.next/static` ne sont PAS copies dedans par Next :
  // c'est au Dockerfile de les mettre a cote, sinon les 3 931 photos produit et
  // tout le CSS manquent a l'appel.
  output: 'standalone',

  // Les branches create/update des formulaires admin ont ete reecrites : le
  // projet compile a zero erreur, on remet donc le garde-fou. `eslint` reste
  // tolere (avertissements de style uniquement).
  typescript: { ignoreBuildErrors: false },
  eslint: { ignoreDuringBuilds: true },

  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      // Supabase Storage (photos produit, fiches techniques, identite…)
      { protocol: 'https', hostname: '*.supabase.co' },
    ],
    formats: ['image/avif', 'image/webp'],

    // ⚠️ ECONOMIE DE BANDE PASSANTE A LA SOURCE.
    // Chaque variante generee declenche UN telechargement de l'original chez
    // l'hebergeur des medias. Par defaut Next propose jusqu'a 3840 px : sur des
    // originaux de 1450 px affiches a ~400 px, ces grandes variantes ne servent
    // a rien et multiplient le trafic. On plafonne a 1200 px, largement suffisant
    // meme sur ecran haute densite.
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [64, 96, 128, 256, 384],

    // Duree MINIMALE de conservation de l'image optimisee. Sans elle, Next
    // retombe sur le `Cache-Control` de l'origine — parfois quelques minutes —
    // et rappelle l'original en boucle. Un an : l'original n'est retelecharge
    // qu'une fois, ce qui divise le trafic sortant d'autant.
    minimumCacheTTL: 60 * 60 * 24 * 365,
  },

  experimental: {
    // Duree pendant laquelle le NAVIGATEUR reutilise une page deja visitee lors
    // d'une navigation (retour arriere, re-clic sur une categorie), sans rien
    // redemander au serveur. Le defaut de Next 14 est de 30 s pour les pages
    // dynamiques — et toutes le sont ici (voir le layout racine).
    // ⚠️ Les deux caches s'additionnent : nginx garde une page 5 minutes, le
    // navigateur 3. Au pire, une modification faite dans l'admin met donc
    // 8 minutes a apparaitre chez un visiteur deja present sur le site. Un
    // rechargement de la page (F5) vide ce cache-ci.
    staleTimes: {
      dynamic: 180,
      static: 300,
    },
    serverActions: {
      bodySizeLimit: '8mb', // file uploads via server actions
      // Explicitly allow the production hostnames so Server Actions are not
      // rejected by the Origin check when served behind Vercel's proxy and,
      // later, the custom domain.
      allowedOrigins: [
        'omegamesure-v3.vercel.app',
        'omegamesure-v3-git-main-outaalite-s-projects.vercel.app',
        'omegamesure.com',
        'www.omegamesure.com',
      ],
    },
  },

  async redirects() {
    // testo Saveris 2 n'est plus commercialise : chaque modele a pour successeur
    // direct un testo 162 (meme lettre, meme capteur). Les fiches Saveris 2 sont
    // depubliees ; leurs adresses — liens externes, favoris, moteurs de
    // recherche — menent au modele qui les remplace plutot qu'a une page 404.
    const saveris2 = {
      'testo-saveris-2-t1': 'testo-162-t1',
      'testo-saveris-2-t2': 'testo-162-t2',
      'testo-saveris-2-t3': 'testo-162-t3',
      'testo-saveris-2-h1': 'testo-162-h1',
      'testo-saveris-2-h2': 'testo-162-h2',
      'testo-saveris-2': 'testo-162-kit-pour-refrigerateurs-kit-pour-la-surveillance-de-la-temperature-au-refrigerateur',
    }
    const familles = [
      'equipements-labo', 'equipements-biomedical', 'balances-bascules', 'consommables',
      'colonnes-chromatographie', 'instruments-mesure', 'capteurs-industriels',
    ].join('|')
    return [
      // The biomedical category used to live at the placeholder slug /biom.
      // Redirect any old link/bookmark to its real page.
      { source: '/biom', destination: '/equipements-biomedical', permanent: true },
      // Anciennes adresses de sous-categories (/famille/sous-categorie), longtemps
      // generees par le carrousel de l'accueil alors qu'aucune route ne leur
      // correspond : elles menent a la page de la famille ouverte sur ?sub=.
      { source: `/:famille(${familles})/:sub`, destination: '/:famille?sub=:sub', permanent: true },
      { source: `/:locale(fr|en|ar)/:famille(${familles})/:sub`, destination: '/:locale/:famille?sub=:sub', permanent: true },
      ...Object.entries(saveris2).flatMap(([ancien, nouveau]) => [
        { source: `/produits/${ancien}`, destination: `/produits/${nouveau}`, permanent: true },
        { source: `/:locale(en|ar)/produits/${ancien}`, destination: `/:locale/produits/${nouveau}`, permanent: true },
      ]),
    ]
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
      {
        source: '/admin/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ]
  },
}

export default withNextIntl(nextConfig)
