import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';
import { ensureSeedAllowed, getAuthErrorResponse } from '@/lib/session-auth';
import { findOrCreateUserTag } from '@/lib/user-tags';

const sampleBookmarks = [
  // Desarrollo Web > Frameworks
  {
    url: 'https://react.dev',
    title: 'React – A JavaScript library for building user interfaces',
    description: 'React lets you build user interfaces out of individual pieces called components. Create your own React components like Thumbnail, LikeButton, and Video.',
    siteName: 'react.dev',
    favicon: 'https://react.dev/favicon.ico',
    image: 'https://react.dev/images/og-home.png',
    tags: ['react', 'javascript', 'frontend', 'desarrollo-web'],
    collectionPath: ['Desarrollo Web', 'Frameworks'],
    isFavorite: true,
  },
  {
    url: 'https://nextjs.org',
    title: 'Next.js by Vercel - The React Framework',
    description: 'Used by some of the worlds largest companies, Next.js enables you to create high-quality web applications with the power of React components.',
    siteName: 'nextjs.org',
    favicon: 'https://nextjs.org/favicon.ico',
    image: 'https://nextjs.org/og.png',
    tags: ['nextjs', 'react', 'javascript', 'frontend'],
    collectionPath: ['Desarrollo Web', 'Frameworks'],
    isFavorite: true,
  },
  {
    url: 'https://vuejs.org',
    title: 'Vue.js - The Progressive JavaScript Framework',
    description: 'An approachable, performant and versatile framework for building web user interfaces.',
    siteName: 'vuejs.org',
    favicon: 'https://vuejs.org/logo.svg',
    tags: ['vue', 'javascript', 'frontend'],
    collectionPath: ['Desarrollo Web', 'Frameworks'],
  },
  {
    url: 'https://svelte.dev',
    title: 'Svelte • Cybernetically enhanced web apps',
    description: 'Svelte is a radical new approach building user interfaces.',
    siteName: 'svelte.dev',
    favicon: 'https://svelte.dev/favicon.png',
    tags: ['svelte', 'javascript', 'frontend'],
    collectionPath: ['Desarrollo Web', 'Frameworks'],
  },

  // Desarrollo Web > CSS & Styling
  {
    url: 'https://tailwindcss.com',
    title: 'Tailwind CSS - Rapidly build modern websites',
    description: 'Tailwind CSS is a utility-first CSS framework for rapidly building modern user interfaces.',
    siteName: 'tailwindcss.com',
    favicon: 'https://tailwindcss.com/favicon.ico',
    image: 'https://tailwindcss.com/og.png',
    tags: ['css', 'tailwind', 'frontend', 'diseño'],
    collectionPath: ['Desarrollo Web', 'CSS & Styling'],
  },
  {
    url: 'https://styled-components.com',
    title: 'styled-components',
    description: 'Visual primitives for the component age.',
    siteName: 'styled-components.com',
    favicon: 'https://styled-components.com/favicon.png',
    tags: ['css-in-js', 'react', 'styling'],
    collectionPath: ['Desarrollo Web', 'CSS & Styling'],
  },

  // Desarrollo Web > Herramientas
  {
    url: 'https://www.typescriptlang.org',
    title: 'TypeScript: JavaScript With Syntax For Types',
    description: 'TypeScript is a strongly typed programming language that builds on JavaScript.',
    siteName: 'typescriptlang.org',
    favicon: 'https://www.typescriptlang.org/favicon.ico',
    tags: ['typescript', 'javascript', 'programación'],
    collectionPath: ['Desarrollo Web', 'Herramientas'],
  },
  {
    url: 'https://github.com',
    title: 'GitHub: Let\'s build from here',
    description: 'GitHub is where over 100 million developers shape the future of software.',
    siteName: 'github.com',
    favicon: 'https://github.com/favicon.ico',
    image: 'https://github.githubassets.com/images/modules/site/social-cards/github-social.png',
    tags: ['git', 'opensource', 'colaboración'],
    collectionPath: ['Desarrollo Web', 'Herramientas'],
    readLater: true,
  },
  {
    url: 'https://vitejs.dev',
    title: 'Vite | Next Generation Frontend Tooling',
    description: 'Next Generation Frontend Tooling',
    siteName: 'vitejs.dev',
    favicon: 'https://vitejs.dev/logo.svg',
    tags: ['bundler', 'build-tools', 'javascript'],
    collectionPath: ['Desarrollo Web', 'Herramientas'],
  },

  // Diseño & UI > Herramientas de Diseño
  {
    url: 'https://figma.com',
    title: 'Figma: The Collaborative Interface Design Tool',
    description: 'Figma is a free, online UI tool to create, collaborate, prototype, and handoff.',
    siteName: 'figma.com',
    favicon: 'https://static.figma.com/app/icon/1/favicon.png',
    image: 'https://www.figma.com/images/og/og-image.png',
    tags: ['diseño', 'ui-ux', 'prototipos', 'colaboración'],
    collectionPath: ['Diseño & UI', 'Herramientas de Diseño'],
    isFavorite: true,
  },
  {
    url: 'https://www.framer.com',
    title: 'Framer – Build stunning websites with AI',
    description: 'Build and publish your site with AI in seconds.',
    siteName: 'framer.com',
    favicon: 'https://framer.com/favicon.ico',
    tags: ['diseño', 'web-design', 'no-code'],
    collectionPath: ['Diseño & UI', 'Herramientas de Diseño'],
    readLater: true,
  },
  {
    url: 'https://sketch.com',
    title: 'Sketch | The digital design platform',
    description: 'Design, collaborate, prototype and handoff.',
    siteName: 'sketch.com',
    favicon: 'https://sketch.com/images/icons/favicon.png',
    tags: ['diseño', 'mac', 'ui-ux'],
    collectionPath: ['Diseño & UI', 'Herramientas de Diseño'],
  },

  // Diseño & UI > Inspiración
  {
    url: 'https://dribbble.com',
    title: 'Dribbble - Discover the World\'s Top Designers',
    description: 'Find Top Designers & Creative Professionals on Dribbble.',
    siteName: 'dribbble.com',
    favicon: 'https://cdn.dribbble.com/assets/favicon-63b2904a073c89b52b19aa08cebc16a154bcf83fee8ecc6c996bcb4e8ab91751.ico',
    tags: ['diseño', 'inspiración', 'portfolio'],
    collectionPath: ['Diseño & UI', 'Inspiración'],
  },
  {
    url: 'https://www.behance.net',
    title: 'Behance - Best Creative Work',
    description: 'Showcase and discover the latest work from top online portfolios.',
    siteName: 'behance.net',
    favicon: 'https://www.behance.net/favicon.ico',
    tags: ['diseño', 'portfolio', 'inspiración'],
    collectionPath: ['Diseño & UI', 'Inspiración'],
  },
  {
    url: 'https://mobbin.com',
    title: 'Mobbin - Mobile Design Patterns',
    description: 'Hand-picked collection of mobile design patterns.',
    siteName: 'mobbin.com',
    favicon: 'https://mobbin.com/favicon.ico',
    tags: ['mobile', 'ui-patterns', 'referencia'],
    collectionPath: ['Diseño & UI', 'Inspiración'],
  },

  // Diseño & UI > Recursos > Iconos
  {
    url: 'https://lucide.dev',
    title: 'Lucide Icons',
    description: 'Beautiful & consistent icon toolkit made by the community.',
    siteName: 'lucide.dev',
    favicon: 'https://lucide.dev/favicon.ico',
    tags: ['iconos', 'svg', 'open-source'],
    collectionPath: ['Diseño & UI', 'Recursos', 'Iconos'],
  },
  {
    url: 'https://heroicons.com',
    title: 'Heroicons',
    description: 'Beautiful hand-crafted SVG icons.',
    siteName: 'heroicons.com',
    favicon: 'https://heroicons.com/favicon.ico',
    tags: ['iconos', 'svg', 'tailwind'],
    collectionPath: ['Diseño & UI', 'Recursos', 'Iconos'],
  },

  // Diseño & UI > Recursos > Colores
  {
    url: 'https://coolors.co',
    title: 'Coolors - The super fast color schemes generator',
    description: 'Generate or browse beautiful color combinations for your designs.',
    siteName: 'coolors.co',
    favicon: 'https://coolors.co/assets/img/favicon.png',
    tags: ['colores', 'paletas', 'diseño'],
    collectionPath: ['Diseño & UI', 'Recursos', 'Colores'],
  },
  {
    url: 'https://colorhunt.co',
    title: 'Color Hunt - Color Palettes for Designers and Artists',
    description: 'Discover the newest hand-picked color palettes.',
    siteName: 'colorhunt.co',
    favicon: 'https://colorhunt.co/favicon.ico',
    tags: ['colores', 'paletas', 'diseño'],
    collectionPath: ['Diseño & UI', 'Recursos', 'Colores'],
  },

  // Productividad
  {
    url: 'https://notion.so',
    title: 'Notion – Your connected workspace',
    description: 'A new tool that blends your everyday work apps into one.',
    siteName: 'notion.so',
    favicon: 'https://www.notion.so/images/favicon.ico',
    image: 'https://www.notion.so/images/meta/default.png',
    tags: ['productividad', 'notas', 'colaboración', 'organización'],
    collectionPath: ['Productividad'],
    isFavorite: true,
  },
  {
    url: 'https://linear.app',
    title: 'Linear – A better way to build products',
    description: 'Streamline issues, sprints, and product roadmaps.',
    siteName: 'linear.app',
    favicon: 'https://linear.app/favicon.ico',
    tags: ['gestión', 'proyectos', 'agile'],
    collectionPath: ['Productividad'],
  },
  {
    url: 'https://raycast.com',
    title: 'Raycast - Blazingly fast, totally extendable launcher',
    description: 'Raycast is a blazingly fast, totally extendable launcher.',
    siteName: 'raycast.com',
    favicon: 'https://raycast.com/favicon.ico',
    tags: ['mac', 'productividad', 'launcher'],
    collectionPath: ['Productividad'],
  },

  // IA > Modelos & APIs
  {
    url: 'https://openai.com',
    title: 'OpenAI',
    description: 'OpenAI is an AI research and deployment company.',
    siteName: 'openai.com',
    favicon: 'https://openai.com/favicon.ico',
    image: 'https://openai.com/content/images/2021/08/OpenAI-logo.png',
    tags: ['ia', 'machine-learning', 'gpt', 'investigación'],
    collectionPath: ['Inteligencia Artificial', 'Modelos & APIs'],
    isFavorite: true,
  },
  {
    url: 'https://huggingface.co',
    title: 'Hugging Face – The AI community building the future',
    description: 'The platform where the machine learning community collaborates.',
    siteName: 'huggingface.co',
    favicon: 'https://huggingface.co/front/assets/huggingface_logo.svg',
    tags: ['ia', 'modelos', 'machine-learning', 'opensource'],
    collectionPath: ['Inteligencia Artificial', 'Modelos & APIs'],
  },
  {
    url: 'https://replicate.com',
    title: 'Replicate – Run open-source models',
    description: 'Run open-source models with a cloud API.',
    siteName: 'replicate.com',
    favicon: 'https://replicate.com/favicon.ico',
    tags: ['ia', 'api', 'modelos'],
    collectionPath: ['Inteligencia Artificial', 'Modelos & APIs'],
    readLater: true,
  },
  {
    url: 'https://anthropic.com',
    title: 'Anthropic | AI Safety Company',
    description: 'AI safety company that creates reliable, interpretable, and steerable AI systems.',
    siteName: 'anthropic.com',
    favicon: 'https://www.anthropic.com/images/icons/favicon-32x32.png',
    tags: ['ia', 'claude', 'llm'],
    collectionPath: ['Inteligencia Artificial', 'Modelos & APIs'],
  },

  // IA > Generación de Imágenes
  {
    url: 'https://stability.ai',
    title: 'Stability AI - Activating humanity',
    description: 'Stability AI is a community-driven, open-source AI company.',
    siteName: 'stability.ai',
    favicon: 'https://stability.ai/favicon.ico',
    tags: ['ia', 'imagenes', 'stable-diffusion'],
    collectionPath: ['Inteligencia Artificial', 'Generación de Imágenes'],
  },
  {
    url: 'https://midjourney.com',
    title: 'Midjourney',
    description: 'An independent research lab exploring new mediums of thought.',
    siteName: 'midjourney.com',
    favicon: 'https://www.midjourney.com/favicon.ico',
    tags: ['ia', 'imagenes', 'arte'],
    collectionPath: ['Inteligencia Artificial', 'Generación de Imágenes'],
    isFavorite: true,
  },

  // Recursos & Inspiración
  {
    url: 'https://producthunt.com',
    title: 'Product Hunt – The best new products in tech',
    description: 'Product Hunt surfaces the best new products, every day.',
    siteName: 'producthunt.com',
    favicon: 'https://www.producthunt.com/favicon.ico',
    image: 'https://ph-static.imgix.net/producthunt-og.png',
    tags: ['productos', 'startups', 'tech', 'tendencias'],
    collectionPath: ['Recursos & Inspiración'],
  },
  {
    url: 'https://indiehackers.com',
    title: 'Indie Hackers: Build Profitable Businesses',
    description: 'Learn from the founders behind hundreds of profitable businesses.',
    siteName: 'indiehackers.com',
    favicon: 'https://indiehackers.com/favicon.ico',
    tags: ['startups', 'emprendimiento', 'negocios'],
    collectionPath: ['Recursos & Inspiración'],
    isFavorite: true,
  },
  {
    url: 'https://dev.to',
    title: 'DEV Community',
    description: 'A constructive and inclusive social network for developers.',
    siteName: 'dev.to',
    favicon: 'https://dev.to/favicon.ico',
    tags: ['comunidad', 'desarrollo', 'artículos'],
    collectionPath: ['Recursos & Inspiración'],
  },

  // Herramientas Dev > Hosting & Deploy
  {
    url: 'https://vercel.com',
    title: 'Vercel: Build and deploy the best Web experiences',
    description: 'Vercel provides developer tools and cloud infrastructure.',
    siteName: 'vercel.com',
    favicon: 'https://vercel.com/favicon.ico',
    image: 'https://vercel.com/og.png',
    tags: ['hosting', 'deploy', 'serverless', 'cloud'],
    collectionPath: ['Herramientas Dev', 'Hosting & Deploy'],
    isFavorite: true,
  },
  {
    url: 'https://netlify.com',
    title: 'Netlify: Develop & deploy the best web experiences',
    description: 'Netlify is the modern web platform for dynamic projects.',
    siteName: 'netlify.com',
    favicon: 'https://www.netlify.com/favicon.ico',
    tags: ['hosting', 'deploy', 'jamstack'],
    collectionPath: ['Herramientas Dev', 'Hosting & Deploy'],
  },
  {
    url: 'https://pages.github.com',
    title: 'GitHub Pages | Websites for you and your projects',
    description: 'Hosted directly from your GitHub repository.',
    siteName: 'pages.github.com',
    favicon: 'https://pages.github.com/favicon.ico',
    tags: ['hosting', 'static-sites', 'github'],
    collectionPath: ['Herramientas Dev', 'Hosting & Deploy'],
  },

  // Herramientas Dev > Bases de Datos
  {
    url: 'https://supabase.com',
    title: 'Supabase | The Open Source Firebase Alternative',
    description: 'Build a backend in less than 2 minutes.',
    siteName: 'supabase.com',
    favicon: 'https://supabase.com/favicon.ico',
    tags: ['database', 'backend', 'baas', 'opensource'],
    collectionPath: ['Herramientas Dev', 'Bases de Datos'],
  },
  {
    url: 'https://planetscale.com',
    title: 'PlanetScale: The database for developers',
    description: 'PlanetScale is the MySQL-compatible, serverless database.',
    siteName: 'planetscale.com',
    favicon: 'https://planetscale.com/favicon.ico',
    tags: ['database', 'mysql', 'serverless'],
    collectionPath: ['Herramientas Dev', 'Bases de Datos'],
  },
  {
    url: 'https://www.prisma.io',
    title: 'Prisma | Next-generation ORM for Node.js & TypeScript',
    description: 'Prisma helps app developers build faster and make fewer errors.',
    siteName: 'prisma.io',
    favicon: 'https://www.prisma.io/favicon.ico',
    tags: ['orm', 'database', 'typescript'],
    collectionPath: ['Herramientas Dev', 'Bases de Datos'],
  },

  // Archivados
  {
    url: 'https://example-old-project.com',
    title: 'Antiguo Proyecto Archivado',
    description: 'Un proyecto anterior que ya no está activo.',
    siteName: 'example-old-project.com',
    tags: ['archivado'],
    collectionPath: ['Archivados'],
    isArchived: true,
  },
];

// Nested collection structure
const collectionStructure = [
  {
    name: 'Desarrollo Web',
    description: 'Recursos y herramientas para desarrollo web',
    color: '#8b5cf6',
    children: [
      { name: 'Frameworks', description: 'Frameworks de JavaScript', color: '#6366f1' },
      { name: 'CSS & Styling', description: 'Herramientas de CSS', color: '#a855f7' },
      { name: 'Herramientas', description: 'Herramientas de desarrollo', color: '#7c3aed' },
    ],
  },
  {
    name: 'Diseño & UI',
    description: 'Herramientas de diseño y recursos UI/UX',
    color: '#ec4899',
    children: [
      { name: 'Herramientas de Diseño', description: 'Apps de diseño', color: '#db2777' },
      { name: 'Inspiración', description: 'Galerías y referencias', color: '#be185d' },
      {
        name: 'Recursos',
        description: 'Recursos de diseño',
        color: '#9d174d',
        children: [
          { name: 'Iconos', description: 'Librerías de iconos', color: '#831843' },
          { name: 'Colores', description: 'Paletas y herramientas de color', color: '#831843' },
        ],
      },
    ],
  },
  {
    name: 'Productividad',
    description: 'Apps y herramientas para ser más productivo',
    color: '#f59e0b',
  },
  {
    name: 'Inteligencia Artificial',
    description: 'Recursos de IA y Machine Learning',
    color: '#06b6d4',
    children: [
      { name: 'Modelos & APIs', description: 'Proveedores de modelos de IA', color: '#0891b2' },
      { name: 'Generación de Imágenes', description: 'Herramientas de IA para imágenes', color: '#0e7490' },
    ],
  },
  {
    name: 'Recursos & Inspiración',
    description: 'Comunidades y recursos de inspiración',
    color: '#10b981',
  },
  {
    name: 'Herramientas Dev',
    description: 'Herramientas para desarrolladores',
    color: '#f97316',
    children: [
      { name: 'Hosting & Deploy', description: 'Plataformas de hosting', color: '#ea580c' },
      { name: 'Bases de Datos', description: 'Servicios de bases de datos', color: '#c2410c' },
    ],
  },
  {
    name: 'Archivados',
    description: 'Proyectos archivados',
    color: '#6b7280',
  },
];

async function createCollectionsRecursive(
  collections: typeof collectionStructure,
  userId: string,
  parentId: string | null = null
): Promise<Map<string, string>> {
  const createdCollections = new Map<string, string>();

  for (const collection of collections) {
    const created = await db.collection.create({
      data: {
        name: collection.name,
        description: collection.description,
        color: collection.color,
        parentId: parentId,
        userId,
      },
    });
    createdCollections.set(collection.name, created.id);
    console.log(`📁 Created collection: ${collection.name}${parentId ? ' (child)' : ''}`);

    // Create children recursively
    if (collection.children && collection.children.length > 0) {
      const childCollections = await createCollectionsRecursive(collection.children, userId, created.id);
      // Merge child collections into main map
      childCollections.forEach((id, name) => createdCollections.set(name, id));
    }
  }

  return createdCollections;
}

// Helper function to get collection ID from path
function getCollectionIdFromPath(
  path: string[],
  collectionMap: Map<string, string>
): string | null {
  if (!path || path.length === 0) return null;
  // The last item in the path is the target collection
  const collectionName = path[path.length - 1];
  return collectionMap.get(collectionName) || null;
}

async function seedDatabase(userId: string) {
  console.log('🌱 Seeding database...');

  try {
    // Check if already seeded
    const existingBookmarks = await db.resource.count({
      where: { userId },
    });
    if (existingBookmarks > 0) {
      console.log('✅ Database already has data, skipping seed');
      return { success: true, message: 'Already seeded', count: existingBookmarks };
    }

    // Create nested collections
    console.log('📁 Creating nested collections...');
    const createdCollections = await createCollectionsRecursive(collectionStructure, userId);

    // Create tags and bookmarks
    let bookmarkCount = 0;
    for (const bookmark of sampleBookmarks) {
      // Get collection ID from path
      const collectionId = getCollectionIdFromPath(bookmark.collectionPath, createdCollections);

      // Create tags
      const tagConnections: { tagId: string }[] = [];
      if (bookmark.tags) {
        for (const tagName of bookmark.tags) {
          const tag = await findOrCreateUserTag(tagName, userId);
          tagConnections.push({ tagId: tag.id });
        }
      }

      // Create bookmark
      await db.resource.create({
        data: {
          url: bookmark.url,
          title: bookmark.title,
          description: bookmark.description,
          siteName: bookmark.siteName,
          favicon: bookmark.favicon,
          image: bookmark.image,
          collectionId: collectionId,
          isFavorite: bookmark.isFavorite || false,
          readLater: bookmark.readLater || false,
          isArchived: bookmark.isArchived || false,
          userId,
          tags: {
            create: tagConnections,
          },
        },
      });
      bookmarkCount++;
    }

    console.log(`✅ Seed completed! Created ${bookmarkCount} bookmarks`);
    return { success: true, message: 'Seed completed', count: bookmarkCount };
  } catch (error) {
    console.error('❌ Seed error:', error);
    return { success: false, error: String(error) };
  }
}

export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/seed');

  try {
    const { user } = await ensureSeedAllowed(request);
    const result = await seedDatabase(user.id);

    if (result.success) {
      logApiInfo(ctx, 'seed.success', { userId: user.id, count: result.count });
      return respondJson(ctx, {
        success: true,
        message: result.message,
        bookmarksCreated: result.count,
      });
    }

    logApiError(ctx, 'seed.failed', result.error);
    return respondJson(
      ctx,
      {
        success: false,
        error: result.error,
      },
      { status: 500 }
    );
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'seed.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }

    logApiError(ctx, 'seed.unexpected', error);
    return respondJson(ctx, { success: false, error: 'Failed to seed workspace' }, { status: 500 });
  }
}
