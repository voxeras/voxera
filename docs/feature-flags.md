# Feature Flag Platform Guide

## Hierarchy & Resolution Logic
1. **User Scope**: Direct override for specific user ID.
2. **Workspace Scope**: Override for specific workspace ID.
3. **Organization Scope**: Override for specific organization ID.
4. **Global Scope**: Default platform setting with deterministic percentage rollouts.

## Deterministic Percentage Rollouts
Consistent bucket assignment is achieved using MD5 hash modulus 100 on `key + ':' + entityId`:
```ts
const bucket = hashToBucket(flagKey, userId);
if (bucket < flag.rolloutPercentage) {
  // Flag enabled
}
```

## React Usage
```tsx
import { FeatureFlag } from '@/components/common/FeatureFlag';
import { useFeatureFlag } from '@/hooks/use-feature-flag';

// Component Wrapper
<FeatureFlag flag="new-composer" fallback={<LegacyComposer />}>
  <UniversalComposer />
</FeatureFlag>

// Hook Usage
const isEnabled = useFeatureFlag('ai-smart-tagger');
```
