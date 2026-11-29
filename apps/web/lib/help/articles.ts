import en from './messages/en.json';
import hi from './messages/hi.json';
import es from './messages/es.json';
import pt from './messages/pt.json';
import fr from './messages/fr.json';
import ta from './messages/ta.json';
import te from './messages/te.json';
import gu from './messages/gu.json';
import bn from './messages/bn.json';
import ml from './messages/ml.json';
import or from './messages/or.json';
import kn from './messages/kn.json';

/**
 * Help articles, shown in the in-app help panel (by page) and on the public /help site.
 * The structure lives here; every word lives in ./messages/<language>.json (synced with Crowdin),
 * keyed "<slug>.title", "<slug>.s<section>.heading", "<slug>.s<section>.b<block>.p" and so on.
 * Untranslated strings fall back to English.
 */
export type HelpBlock = { p: string } | { steps: string[] } | { list: string[] } | { note: string };
export type HelpCategory = 'Getting started' | 'Publishing' | 'Engagement' | 'Growth' | 'Account';

export interface HelpArticle {
  slug: string;
  title: string;
  summary: string;
  category: HelpCategory;
  /** Translated category name, for display. */
  categoryLabel: string;
  /** App paths this article is about; the help panel shows it on pages that start with one. */
  paths: string[];
  body: Array<{ heading?: string; blocks: HelpBlock[] }>;
}

type BlockShape = { type: 'p' | 'note' } | { type: 'steps' | 'list'; count: number };
interface ArticleShape {
  slug: string;
  category: HelpCategory;
  paths: string[];
  sections: Array<{ heading: boolean; blocks: BlockShape[] }>;
}

const STRUCTURE: ArticleShape[] = [
  {
    "slug": "connect-accounts",
    "category": "Getting started",
    "paths": [
      "/social",
      "/home"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "p"
          },
          {
            "type": "steps",
            "count": 4
          },
          {
            "type": "note"
          }
        ]
      },
      {
        "heading": true,
        "blocks": [
          {
            "type": "p"
          }
        ]
      }
    ]
  },
  {
    "slug": "compose-and-schedule",
    "category": "Publishing",
    "paths": [
      "/compose",
      "/calendar",
      "/planner",
      "/publishing"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "steps",
            "count": 4
          },
          {
            "type": "p"
          }
        ]
      },
      {
        "heading": true,
        "blocks": [
          {
            "type": "p"
          }
        ]
      }
    ]
  },
  {
    "slug": "edit-images",
    "category": "Publishing",
    "paths": [
      "/compose",
      "/media"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "steps",
            "count": 5
          },
          {
            "type": "p"
          }
        ]
      },
      {
        "heading": true,
        "blocks": [
          {
            "type": "p"
          }
        ]
      }
    ]
  },
  {
    "slug": "trim-video",
    "category": "Publishing",
    "paths": [
      "/compose",
      "/media"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "steps",
            "count": 4
          },
          {
            "type": "p"
          }
        ]
      },
      {
        "heading": true,
        "blocks": [
          {
            "type": "list",
            "count": 2
          }
        ]
      }
    ]
  },
  {
    "slug": "inbox",
    "category": "Engagement",
    "paths": [
      "/inbox"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "p"
          },
          {
            "type": "p"
          }
        ]
      },
      {
        "heading": true,
        "blocks": [
          {
            "type": "p"
          }
        ]
      }
    ]
  },
  {
    "slug": "inbox-automation",
    "category": "Engagement",
    "paths": [
      "/inbox/automation",
      "/automations"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "p"
          },
          {
            "type": "list",
            "count": 3
          },
          {
            "type": "note"
          }
        ]
      }
    ]
  },
  {
    "slug": "crm-helpdesk",
    "category": "Engagement",
    "paths": [
      "/integrations",
      "/inbox"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "p"
          },
          {
            "type": "list",
            "count": 4
          }
        ]
      },
      {
        "heading": true,
        "blocks": [
          {
            "type": "p"
          }
        ]
      }
    ]
  },
  {
    "slug": "reviews",
    "category": "Engagement",
    "paths": [
      "/reviews"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "p"
          },
          {
            "type": "steps",
            "count": 3
          },
          {
            "type": "note"
          }
        ]
      },
      {
        "heading": true,
        "blocks": [
          {
            "type": "p"
          }
        ]
      }
    ]
  },
  {
    "slug": "ads-boost",
    "category": "Growth",
    "paths": [
      "/ads",
      "/compose",
      "/publishing"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "steps",
            "count": 4
          },
          {
            "type": "p"
          },
          {
            "type": "p"
          }
        ]
      }
    ]
  },
  {
    "slug": "listening",
    "category": "Growth",
    "paths": [
      "/listening"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "p"
          },
          {
            "type": "p"
          }
        ]
      }
    ]
  },
  {
    "slug": "influencers",
    "category": "Growth",
    "paths": [
      "/influencers"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "p"
          },
          {
            "type": "note"
          }
        ]
      }
    ]
  },
  {
    "slug": "plans-limits",
    "category": "Account",
    "paths": [
      "/settings",
      "/organizations"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "p"
          },
          {
            "type": "p"
          }
        ]
      }
    ]
  },
  {
    "slug": "privacy-data",
    "category": "Account",
    "paths": [
      "/settings/privacy",
      "/settings"
    ],
    "sections": [
      {
        "heading": false,
        "blocks": [
          {
            "type": "p"
          },
          {
            "type": "p"
          }
        ]
      }
    ]
  }
] as ArticleShape[];

const MESSAGES: Record<string, Record<string, string>> = { en, hi, es, pt, fr, ta, te, gu, bn, ml, or, kn };

function textFor(locale: string) {
  const pack = MESSAGES[locale] || {};
  return (key: string) => pack[key] || (en as Record<string, string>)[key] || '';
}

const cache = new Map<string, HelpArticle[]>();

/** All articles in a language (English for anything not yet translated). */
export function helpArticles(locale = 'en'): HelpArticle[] {
  const hit = cache.get(locale);
  if (hit) return hit;
  const t = textFor(locale);
  const articles = STRUCTURE.map((a) => ({
    slug: a.slug,
    title: t(`${a.slug}.title`),
    summary: t(`${a.slug}.summary`),
    category: a.category,
    categoryLabel: t(`category.${a.category}`) || a.category,
    paths: a.paths,
    body: a.sections.map((sec, si) => ({
      ...(sec.heading ? { heading: t(`${a.slug}.s${si}.heading`) } : {}),
      blocks: sec.blocks.map((b, bi): HelpBlock => {
        const base = `${a.slug}.s${si}.b${bi}`;
        if (b.type === 'p') return { p: t(`${base}.p`) };
        if (b.type === 'note') return { note: t(`${base}.note`) };
        const items = Array.from({ length: (b as { count: number }).count }, (_, i) => t(`${base}.${i}`));
        return b.type === 'steps' ? { steps: items } : { list: items };
      }),
    })),
  }));
  cache.set(locale, articles);
  return articles;
}

/** English articles (public /help pages and older callers). */
export const HELP_ARTICLES: HelpArticle[] = helpArticles('en');

export function helpArticle(slug: string, locale = 'en') {
  return helpArticles(locale).find((a) => a.slug === slug) || null;
}

/** Articles for the page the user is on, most specific path first. */
export function articlesForPath(pathname: string, locale = 'en') {
  const scored = helpArticles(locale).map((a) => ({
    a,
    score: Math.max(-1, ...a.paths.filter((p) => pathname === p || pathname.startsWith(`${p}/`)).map((p) => p.length)),
  }));
  return scored
    .filter((x) => x.score >= 0)
    .sort((x, y) => y.score - x.score)
    .map((x) => x.a);
}

export function searchHelp(query: string, locale = 'en') {
  const q = query.trim().toLowerCase();
  const all = helpArticles(locale);
  if (!q) return all;
  const text = (a: HelpArticle) =>
    [a.title, a.summary, ...a.body.flatMap((s) => [s.heading || '', ...s.blocks.flatMap((b) => ('p' in b ? [b.p] : 'note' in b ? [b.note] : 'steps' in b ? b.steps : b.list))])].join(' ').toLowerCase();
  return all.filter((a) => q.split(/\s+/).every((word) => text(a).includes(word)));
}
