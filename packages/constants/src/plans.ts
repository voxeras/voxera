export const DEFAULT_PLANS = [
  {
    slug: 'free',
    name: 'Free',
    limits: {
      workspaces: 1,
      members: 1,
      socialAccounts: 3,
      aiCredits: 10,
      storageBytes: 1024 * 1024 * 50 // 50MB
    }
  },
  {
    slug: 'starter',
    name: 'Starter',
    limits: {
      workspaces: 1,
      members: 3,
      socialAccounts: 10,
      aiCredits: 100,
      storageBytes: 1024 * 1024 * 1024 * 5 // 5GB
    }
  },
  {
    slug: 'professional',
    name: 'Professional',
    limits: {
      workspaces: 3,
      members: 10,
      socialAccounts: 25,
      aiCredits: 500,
      storageBytes: 1024 * 1024 * 1024 * 20 // 20GB
    }
  },
  {
    slug: 'business',
    name: 'Business',
    limits: {
      workspaces: 10,
      members: 25,
      socialAccounts: 50,
      aiCredits: 2000,
      storageBytes: 1024 * 1024 * 1024 * 100 // 100GB
    }
  },
  {
    slug: 'enterprise',
    name: 'Enterprise',
    limits: {
      workspaces: -1, // Unlimited
      members: -1,
      socialAccounts: -1,
      aiCredits: -1,
      storageBytes: 1024 * 1024 * 1024 * 1024 // 1TB
    }
  }
];
