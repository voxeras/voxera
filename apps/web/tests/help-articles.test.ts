import { HELP_ARTICLES, articlesForPath, helpArticle, searchHelp } from '../lib/help/articles';

describe('help articles', () => {
  it('have unique slugs and some content', () => {
    const slugs = HELP_ARTICLES.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const a of HELP_ARTICLES) expect(a.body.length).toBeGreaterThan(0);
  });

  it('shows the most specific articles for a page first', () => {
    const forAutomation = articlesForPath('/inbox/automation').map((a) => a.slug);
    expect(forAutomation[0]).toBe('inbox-automation');
    expect(forAutomation).toContain('inbox');
    expect(articlesForPath('/inboxes').map((a) => a.slug)).not.toContain('inbox');
  });

  it('searches titles and body text, all words required', () => {
    expect(searchHelp('yelp replies').map((a) => a.slug)).toEqual(['reviews']);
    expect(searchHelp('cover youtube').map((a) => a.slug)).toContain('trim-video');
    expect(searchHelp('')).toHaveLength(HELP_ARTICLES.length);
    expect(helpArticle('nope')).toBeNull();
  });
});
