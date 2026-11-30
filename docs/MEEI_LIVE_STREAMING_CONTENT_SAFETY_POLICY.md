# MEEi Live Streaming Content Safety Policy

**Status:** Founder-approved product requirements; not implemented or activated  
**Repository branch:** `feature/premium-ludo-chess-games`  
**Scope:** Public MEEi Live streams

## 1. Regional policy

The country groups and their rules must be configurable by Owner Admin. The group called **Arab Muslim countries** must be an explicit, manually maintained country list in Owner Admin. Do not infer membership from religion, demographics, or automated classification.

### 1.1 India, Bangladesh, Pakistan, Nepal, and countries in the Owner Admin-managed Arab Muslim country list

Prohibited on camera during Live:
- Firearms and guns.
- Knives and other weapons.
- Smoking.
- Displaying whiskey or other alcoholic beverages, or drinking alcohol.
- Displaying ganja/weed/cannabis.

Allowed:
- Juice, snacks, cold drinks, water, tea, and coffee.

### 1.2 All other countries

- Normal tobacco smoking is allowed.
- Displaying alcoholic beverages or drinking alcohol is prohibited.
- Firearms, knives, and other prohibited weapons are prohibited.
- Juice, snacks, cold drinks, water, tea, and coffee are allowed.

### 1.3 Cannabis / ganja / weed — worldwide clarification

The founder clarified that people may consume ganja/weed, but it must not be shown on camera. This clarification applies worldwide, including countries where cannabis is legal:
- Cannabis consumption itself is not a Live-policy violation.
- Displaying cannabis/ganja/weed on camera is prohibited worldwide.
- Do not penalize a user solely on an assumption that they consumed cannabis when no prohibited on-camera display is established.

This is a specific clarification to the earlier draft that proposed prohibiting cannabis display **and consumption** in the first country group. The earlier blanket consumption prohibition is superseded.

**Implementation interpretation to validate before enforcement:** Where the regional smoking rule prohibits smoking, the policy engine must distinguish the founder's worldwide cannabis-consumption clarification from visible smoking. If a stream visibly shows smoking in a region where smoking is prohibited, apply the regional smoking rule; do not infer cannabis use from smoke alone.

### 1.4 Driving — worldwide

Live streaming while driving is prohibited in every country. This includes evidence that the broadcaster is operating a vehicle, such as actively holding/operating the steering wheel while streaming. Do not automatically treat a passenger or a person in a parked vehicle as the driver without sufficient evidence.

## 2. Enforcement ladder

Maintain separate strike histories for ordinary Live-content violations and driving/steering violations.

### 2.1 Ordinary Live-content violations

1. First confirmed violation: first warning.
2. Second confirmed violation: second warning.
3. Third confirmed violation: suspend the user's Live feature for one month.

### 2.2 Driving / steering violations — worldwide

1. First confirmed violation: warning 1.
2. Second confirmed violation: warning 2.
3. Third confirmed violation: suspend the user's Live feature for three months.

The driving ladder is separate and stricter. Do not combine driving strikes with ordinary content strikes unless the founder explicitly changes this rule.

## 3. Detection, review, and appeals

- AI video moderation should continuously assess Live video for prohibited objects and behaviour.
- Do not impose a warning or suspension based on one ambiguous frame alone. Require repeated/continuous visual evidence and an appropriate confidence threshold.
- Provide a human-review path for uncertain or high-impact cases before a suspension is finalized.
- Provide an appeal path for moderation decisions and false detections.
- Preserve the relevant evidence and decision rationale according to a separately approved privacy, retention, and legal policy.
- Do not claim perfect AI detection. Detection limits, latency, false positives, and regional coverage must be tested before launch.

## 4. Owner Admin controls and auditability

Owner Admin must be able to:
- Maintain the explicit country list for the Arab Muslim country group.
- Configure country/group-specific content rules and allowed/prohibited categories.
- Configure the ordinary and driving strike ladders and suspension durations.
- Review warning, suspension, moderation, and appeal history.
- See the evidence and reason associated with each moderation decision, subject to role-based access.
- Audit who changed a rule, when it changed, and the previous/new values.

Routine policy configuration should not require a new APK release. Enforce rules server-side; do not rely only on client-side checks.

## 5. Safety, privacy, and launch gates

- Driving enforcement is intended to reduce distracted-driving risk. It must be designed to avoid unsupported assumptions about passengers, parked vehicles, or ambiguous footage.
- Apply human review and appeals for uncertain detections and significant sanctions.
- Complete legal review for relevant countries before enabling regional rules or evidence collection.
- Define secure evidence access, retention, deletion, and audit logging before production rollout.
- No production moderation, warning, suspension, database, or Admin Panel behaviour is activated by this requirements document.

## 6. Explicitly not authorized by this document

This document records product policy only. It does not authorize:
- Implementing or activating AI moderation.
- Applying database migrations or changing production Supabase configuration.
- Enabling automatic warnings, suspensions, or bans in production.
- Purchasing paid moderation, video-processing, or storage services.
- Merging the pull request or deploying changes.

Any such work must follow the founder's explicit approval and the project's normal testing/release process.
