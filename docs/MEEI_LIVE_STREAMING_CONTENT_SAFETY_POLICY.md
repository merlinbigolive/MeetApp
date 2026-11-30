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


### 2.3 Threats and intimidation during Live — severe safety category

The founder specified a separate, stricter rule for a broadcaster who threatens another person in front of Live viewers, for example:
- Saying or showing that they are going to beat/kill someone.
- Threatening to go to another person's home to harm or intimidate them.
- Continuing to threaten, intimidate, or show off a stated intent to harm someone to the audience after receiving a warning.

Enforcement requirement:
1. When a credible threat is identified, issue one clear warning and direct the broadcaster to stop the threatening behaviour.
2. If the broadcaster does not stop and continues the threatening behaviour after that warning, apply a **one-year restricted-access sanction** with these exact permissions:
   - **Cannot host/start Live streams** for one year.
   - **Can still join/watch Live streams** as a viewer.
   - **Can enter Audio Rooms** as a listener and watch, listen, comment, and send gifts.
   - **Cannot take/occupy a speaker seat in an Audio Room** for one year.
3. The threatening user's profile/Public ID is restricted from ordinary opening for the first **three complete months** after the sanction begins. It cannot be unlocked with points during this initial three-month period. Only after the three-month restriction period has fully elapsed may a viewer open the profile through the **SVIP 500-point unlock** route. The **viewer who wants to open the restricted profile pays the 500 SVIP Points from their own account**. Once that viewer successfully unlocks the profile, it remains permanently open to that viewer (not merely for a temporary access window). This profile unlock does not end or shorten the one-year Live-hosting / Audio-Room-seat restrictions.
4. Record the warning, evidence, decision, sanction start/end dates, reviewer, profile unlock eligibility date, SVIP point transaction, and any appeal in the Admin Panel.
5. This threat category is separate from ordinary content and driving strike counters.

**Review safeguards:** Establish a credible threat and continued conduct from context and evidence, not a single ambiguous phrase or joke interpreted in isolation. Route uncertain or high-impact cases to human review. Provide an appeal path. Imminent threats require a separately counsel-reviewed emergency escalation process; do not rely on an automated AI decision alone.

**SVIP unlock implementation detail:** Founder-confirmed: the 500-point cost is paid by the viewer who wants to open the restricted user's profile, and a successful unlock grants that viewer permanent profile access after the full three-month restriction period. The debit must be recorded against the viewer's SVIP Points balance and the unlock must be auditable. Any insufficient-balance handling, failed-transaction recovery, and refund rules must be specified and tested before implementing point transactions.
## 3. Detection, review, and appeals

- AI video/audio moderation should continuously assess Live streams for prohibited objects, behaviour, and credible threats. Threat detection may require audio transcription and contextual review, not video-only object detection.
- Do not impose a warning or suspension based on one ambiguous frame or isolated phrase alone. Require contextual/repeated evidence appropriate to the alleged behaviour and an appropriate confidence threshold.
- Provide a human-review path for uncertain or high-impact cases before a suspension is finalized.
- Provide an appeal path for moderation decisions and false detections.
- Preserve the relevant evidence and decision rationale according to a separately approved privacy, retention, and legal policy.
- Do not claim perfect AI detection. Detection limits, latency, false positives, and regional coverage must be tested before launch.

## 4. Owner Admin controls and auditability

Owner Admin must be able to:
- Maintain the explicit country list for the Arab Muslim country group.
- Configure country/group-specific content rules and allowed/prohibited categories.
- Configure the ordinary, driving, and severe-threat enforcement ladders and suspension durations.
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
