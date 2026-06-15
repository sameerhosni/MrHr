avaiLo T2 — WorkForce (SME Edition)  **BRD v2.0**

**avaiLo**

T2 Workforce Intelligence Platform

**WorkForce — SME Edition**

Business Requirements Document  ·  v2.0

*Smart Attendance, Simplified.*

Biometric attendance, gamified journeys, and AI-powered performance insights — built for Saudi SMEs.

Prepared by the Product Team  ·  April 2026

**CONFIDENTIAL — Internal & Authorized Review Only**


# **Document Control**
### **Revision History**

|**Version**|**Date**|**Author**|**Status**|**Summary**|
| :- | :- | :- | :- | :- |
|1\.0|March 2026|Product Team|Draft|Initial short BRD — Phase 1 MVP scope|
|2\.0|April 2026|Product Team|Draft — For Review|SME Edition: expanded functional spec, beacon integration, WhatsApp digests, scheduled invitations, multi-biometric aha moment, admin/employee journey split|

### **Document Metadata**

|**Field**|**Value**|
| :- | :- |
|Product|avaiLo T2 — WorkForce (SME Edition)|
|Target Market|Kingdom of Saudi Arabia — SMEs (10–50 employees)|
|Document Owner|Head of Product, avaiLo|
|Classification|Confidential — Internal & Authorized Review Only|
|Related Artifacts|Landing page v4, UX assessment deck, CX/GTM strategy, Replit build prompt|
|Approval Required From|CEO, CPO, CTO, Head of Design, Head of GTM|

### **Glossary (quick reference — full glossary in Appendix A)**

|**Term**|**Definition**|
| :- | :- |
|T2|avaiLo's second-generation Workforce Intelligence Platform|
|WorkForce|The MVP attendance application within T2|
|Authentica|avaiLo's Enterprise SSO provider (one-tap, passwordless)|
|Aha Moment|A designed emotional peak that converts trial users to advocates|
|Journey Map|The gamified onboarding and engagement spine of the product|
|Beacon Device|Optional BLE hardware that enables geofence-free, presence-based attendance|
|Balance Points|Redeemable points (spendable in the rewards marketplace)|
|Total Points|Lifetime points earned (used for badges and status)|
|Streak|Consecutive days of on-time check-ins|


# **Table of Contents**
*This BRD is organized into five parts and a set of appendices. Section navigation is built on Word heading styles — use the Navigation Pane (View → Navigation Pane) for quick access.*

**Part I — Strategic Foundation**

1\. Executive Summary

2\. Product Vision & Positioning

3\. Market Context & Opportunity

4\. Business Objectives & Success Metrics

**Part II — Users & Use Cases**

5\. Target Market & Segmentation

6\. User Personas

7\. Key User Journeys

8\. User Stories & Epics

**Part III — Product Requirements**

9\. Product Scope (In / Out)

10\. Functional Requirements — by Module

11\. Non-Functional Requirements

12\. UX Principles & Design System

13\. Gamification Framework

14\. AI & Intelligence Layer

**Part IV — Technical Architecture**

15\. System Architecture

16\. Technology Stack

17\. Data Model Overview

18\. Integrations (incl. Beacon Device)

19\. Security, Privacy & KSA Compliance

**Part V — Business & Execution**

20\. Business Model & Pricing

21\. Go-to-Market Strategy

22\. Phase 2 Roadmap

23\. Risks & Mitigations

**Appendices**

A. Glossary

B. Screen Inventory

C. MoSCoW Summary

D. Acceptance Criteria Template

E. Points & Gamification Economy

F. Sample Notification Copy (AR + EN)



**PART I**

**Strategic Foundation**

*Why this product exists, who it is for, and what success looks like.*


# **1. Executive Summary**
avaiLo T2 — WorkForce (SME Edition) is a biometric-first, gamified attendance application purpose-built for Saudi Arabian small and medium businesses with 10–50 employees. It is the first module of the T2 Workforce Intelligence Platform — a full HR suite that will expand through 2026–2027 into task management, performance evaluation, payroll (Mudad / GOSI / WPS), and conversational AI.

This BRD covers Phase 1 (WorkForce MVP) with full functional depth: landing and acquisition, onboarding, multi-biometric enrollment (fingerprint, face, voice), GPS and optional Beacon-based check-in, the gamified Journey Map, leaderboards and rewards, the admin dashboard, WhatsApp performance digests, and scheduled invitation workflows. It also outlines the Phase 2 roadmap so stakeholders can align on the full product vision from day one.

|<p>**The WorkForce thesis**</p><p>Saudi SME managers run attendance in spreadsheets. It's painful, error-prone, and creates zero insight. WorkForce replaces the spreadsheet in under 3 minutes of first use — with a biometric, buddy-punch-proof check-in and a managerial daily report that lands on WhatsApp the next morning.</p><p>We win the market by making the first 3 minutes of the product feel magical (two designed Aha Moments), by speaking Saudi-dialect Arabic natively, and by delivering insights through WhatsApp — the channel Saudi managers actually live in.</p>|
| :- |

### **1.1 What's new in v2.0**
Version 2.0 of this BRD materially expands the v1.0 scope based on updated design artifacts, competitive learnings, and early pilot feedback. Key additions include:

- **Beacon Device integration —** optional BLE hardware for geofence-free, indoor-accurate presence detection (differentiator vs Jisr, Mudad apps).
- **WhatsApp Performance Digests —** native daily/weekly summaries delivered to manager WhatsApp with configurable send times.
- **Scheduled Invitations —** HR can pre-schedule in-app or email invitations with custom message templates and shift assignments.
- **Triple-Biometric Aha Moment —** a new +30 pt "Full Security Unlocked" celebration when users activate all three biometrics, with built-in social share.
- **Early Check-out Detection —** automatic warning and audit-log flag when an employee checks out <30 min after check-in.
- **Dual Journey Tracks —** distinct Admin (12 milestones) and Employee (8 milestones) journeys with role-appropriate rewards.
- **Balance vs Total Points model —** introduces a spendable Balance currency for the rewards marketplace while preserving lifetime Total for status and badges.
- **Badge Progression Tiers —** Starter → Bronze → Silver → Gold → Platinum, visible in the home header.
- **Anti-spoofing —** added as a functional requirement for face recognition (liveness detection).
- **Viral share loops —** share buttons on aha moments and milestones to drive referral-led acquisition.

### **1.2 Success in one line**

|<p>**If we win**</p><p>A Saudi SME owner installs WorkForce on a Sunday morning, sets up her office in 90 seconds, her 12 employees check in via fingerprint before 9 AM, and a WhatsApp digest lands on her phone by 9:05 AM showing who was on time. She never opens her spreadsheet again. Within 7 months she upgrades to the full T2 suite.</p>|
| :- |


# **2. Product Vision & Positioning**
### **2.1 Vision Statement**

|<p>**Vision**</p><p>To become the workforce intelligence layer of every Saudi SME — starting with the world's smoothest check-in, growing into a complete, AI-powered HR operating system that speaks Arabic the way Saudis actually speak it.</p>|
| :- |

### **2.2 Product Positioning Canvas**

|**Dimension**|**Position**|
| :- | :- |
|For|Saudi SME owners, managers, and HR leads running teams of 10–50|
|Who need|A frictionless way to verify attendance, motivate employees, and receive daily performance intelligence — without training, spreadsheets, or buddy-punching|
|Our product|avaiLo T2 — WorkForce|
|Is a|Biometric-first, gamified workforce intelligence platform|
|That|Delivers two Aha Moments in the first 3 minutes (first biometric check-in + first managerial report on WhatsApp), replacing spreadsheets as the system of record for team attendance|
|Unlike|Jisr, Mudad apps, Zoho People, and manual spreadsheets|
|We|Speak Saudi-dialect Arabic natively, push insights to WhatsApp (not email), and make day-one onboarding feel like a game instead of a setup wizard|

### **2.3 Positioning Pillars**
**Pillar 1 — Arabic-first, Saudi-native**

Every label, notification, digest, and AI response is authored in Saudi-dialect Arabic by a native speaker. English is a first-class alternative but never the default. This is a moat against global SaaS competitors (BambooHR, Zoho) who translate rather than localize.

**Pillar 2 — Three-minute Aha**

The entire product is engineered backward from two designed Aha Moments: (a) the first successful biometric check-in with confetti + Journey Map update, and (b) the first Shift Complete report with earned points. If a new user does not reach both within their first session, we have failed.

**Pillar 3 — WhatsApp is the dashboard**

Saudi SME managers live in WhatsApp. WorkForce treats WhatsApp as a first-class delivery channel — not a nice-to-have. Daily attendance digests, weekly performance summaries, leave approvals, and team celebrations all flow through WhatsApp Business API.

**Pillar 4 — Gamification with dignity**

Points, streaks, badges, and leaderboards must motivate without humiliating. Employee leaderboard rows show initials only; no public shaming for absences; language in nudges is always encouraging ("you're one day from a 5-day streak") never punitive ("you broke your streak").

**Pillar 5 — Hardware + software flexibility**

Most SMEs will run WorkForce phone-only with GPS geofencing. But a subset — warehouses, retail stores, factories — have weak GPS indoors. The optional Beacon Device ( a branded BLE dongle) delivers metre-level presence accuracy for these cases, positioning avaiLo as the only player with a unified mobile + hardware play.

### **2.4 Brand Architecture**

|**Level**|**Name**|**Role**|
| :- | :- | :- |
|Parent brand|avaiLo|The company|
|Platform|T2 — Workforce Intelligence Platform|The long-term product suite|
|Module 1 (this BRD)|WorkForce|Biometric attendance MVP|
|Future modules|Tasks, Performance, Payroll, Engage, Learn|Phase 2 rollout|
|Auth provider|Authentica|avaiLo's Enterprise SSO (One tap. No password.)|
|Hardware|avaiLo Beacon|Optional BLE dongle for indoor presence detection|


# **3. Market Context & Opportunity**
### **3.1 Market Size (Saudi Arabia)**

|**Segment**|**Estimated Count**|**Average Employees**|**Addressable ARR**|
| :- | :- | :- | :- |
|Micro (1–9 employees)|~900,000|4|Free tier — lead funnel|
|Small (10–49)|~160,000|22|~SAR 633M (at SAR 15/emp/mo)|
|Medium (50–249)|~28,000|100|~SAR 403M (at SAR 12/emp/mo)|
|Large (250+)|~3,500|500|Enterprise — custom pricing|

*Core target = Small segment (10–49 employees). Primary ARR opportunity ≈ SAR 633M. Expansion into Medium via T2 Phase 2 (Tasks + Performance + Payroll) grows SAM to SAR 1B+.*

### **3.2 Macro Tailwinds**
- **Saudi Vision 2030 —** SME contribution to GDP targeted to grow from 20% to 35%. Monshaat and SAMA actively fund SME digitization.
- **Nitaqat & Saudization —** strict labor compliance requirements make attendance record-keeping a legal obligation, not a nice-to-have.
- **Mudad mandate —** WPS wage protection and attendance integration with Mudad is now mandatory. Every SME needs digital attendance.
- **Smartphone penetration ~98% —** the highest in MENA. Mobile-first is the only viable play.
- **WhatsApp dominance —** the de facto business communication channel. A WhatsApp-native product has an inherent distribution advantage.

### **3.3 Competitive Landscape**

|**Competitor**|**Strength**|**Weakness**|**Our Edge**|
| :- | :- | :- | :- |
|Jisr HR|Established brand, full suite|Complex UI, not Saudi-dialect, slow onboarding|3-minute Aha, WhatsApp-native, gamified|
|Mudad app|Government-backed, free|Compliance-only, zero engagement layer|Actual product experience, engagement data|
|Zoho People / BambooHR|Mature, feature-rich|English-first, priced in USD, no KSA localization|KSA-native, SAR pricing, WPS/GOSI ready|
|Spreadsheets + WhatsApp groups|Free, familiar|No verification, buddy-punching, zero insight|Biometric trust + automated digests|
|Local SIs (custom builds)|Relationship-sold|Expensive, slow, no mobile-first|SaaS pricing, instant deployment|

### **3.4 The Jobs-To-Be-Done**
SME managers in KSA are hiring WorkForce to do four jobs:

1. "Stop buddy-punching without making my team feel distrusted."
1. "Give me a 10-second snapshot every morning of who showed up on time."
1. "Make my Saudization compliance paperwork painless and audit-ready."
1. "Replace the 6 WhatsApp groups I use to track leave, late arrivals, and excuses."

|<p>**Strategic insight**</p><p>The job isn't "attendance tracking." The job is "give me signal with zero friction." Every feature in this BRD must reduce manager decision latency — from "what happened this morning" to "what do I do about it."</p>|
| :- |


# **4. Business Objectives & Success Metrics**
### **4.1 Business Objectives**

|**#**|**Objective**|**Why it matters**|
| :- | :- | :- |
|BO-1|Reach 500 paying SMEs by end of 2026|Market beachhead — enough density to drive word-of-mouth in Riyadh and Jeddah|
|BO-2|Hit 70% 30-day retention|Proves product–market fit for the attendance module|
|BO-3|Achieve $40 CAC via WhatsApp-led GTM|Validates that our channel thesis is economically defensible|
|BO-4|Secure 75% M7 renewal rate|Signals real ROI, not just novelty|
|BO-5|Drive 30%+ organic referral rate|Viral share loops (aha moment shares, team invitations) work as designed|
|BO-6|Convert 20% of WorkForce customers to T2 (multi-module) by M12|Unlocks platform ARR expansion — Phase 2 thesis|

### **4.2 Product Success Metrics (North Star + Driver KPIs)**
**North Star:** 

*Daily Verified Check-ins per Active Company. This single metric captures everything — acquisition (companies), activation (verified check-ins), and habit (daily frequency).*

**Driver KPIs (tracked weekly):**

|**Metric**|**Target**|**What it signals**|
| :- | :- | :- |
|Time from install → first check-in|< 3 minutes|Onboarding friction (Aha 1)|
|First Shift-Complete report viewed|> 75% of users|Value delivery (Aha 2)|
|Triple-biometric activation rate|> 40%|Engagement depth|
|Manager adds first employee within 7 days|> 60%|Team activation|
|Daily check-in rate per active user|> 90%|Core habit formed|
|% managers who enabled WhatsApp digest|> 70%|Channel fit|
|% managers who no longer use spreadsheet by day 30|> 80%|Core value replaced|
|30-day retention (DAU/MAU proxy)|> 70%|PMF signal|
|M7 renewal rate|> 75%|ROI confirmed|
|Referral-driven sign-ups|> 30%|Viral loop healthy|
|NPS (measured after M2)|> 50|Advocacy strength|

### **4.3 Engagement & Behavioral Metrics**

|**Metric**|**Target**|
| :- | :- |
|Journey Map completion (Employee, 8 milestones)|> 60% within 14 days|
|Journey Map completion (Admin, 12 milestones)|> 50% within 30 days|
|Weekly active streak holders|> 40% of DAU|
|Leaderboard views per user per week|> 3|
|Rewards marketplace redemption rate (Phase 2)|> 25% of eligible users/quarter|
|Aha Moment share rate (social)|> 15%|

### **4.4 Operational & Support Metrics**

|**Metric**|**Target**|
| :- | :- |
|Support tickets per 100 active users|< 3 / month|
|Biometric enrollment first-try success|> 92%|
|GPS mismatch false positive rate|< 2%|
|App crash-free sessions|> 99.5%|
|WhatsApp digest deliverability|> 98%|



**PART II**

**Users & Use Cases**

*Who we build for, what they are trying to accomplish, and the journeys that deliver value.*


# **5. Target Market & Segmentation**
### **5.1 Primary ICP (Ideal Customer Profile)**

|**Attribute**|**Value**|
| :- | :- |
|Company size|10–50 employees|
|Industries (priority order)|Retail, F&B, Professional Services, Logistics, Manufacturing, Clinics|
|Geography|Tier 1: Riyadh, Jeddah, Dammam. Tier 2: Khobar, Mecca, Medina, Buraydah.|
|Decision-maker|Owner / GM (companies <30 emp) or HR Manager (companies 30–50)|
|Tech sophistication|Medium-low. Uses WhatsApp daily. May or may not have existing HR tool.|
|Pain intensity|Manual attendance tracking; spreadsheet fatigue; Mudad compliance stress|
|Willingness to pay|SAR 10–20 per employee per month is acceptable if ROI is visible within 2 weeks|
|Hardware appetite|Open to Beacon for retail/warehouse; phone-only default for office-based SMEs|

### **5.2 Secondary Segments (Expansion)**
- **Expats-dense workforces —** construction, contracting, logistics. Multi-language support is critical; Arabic + English + Urdu/Hindi added in Phase 2.
- **Multi-branch SMEs —** franchise F&B chains with 3–10 locations. Phase 2 multi-location management becomes a key upsell.
- **Ministry / semi-gov agencies —** not pursued in Phase 1. Requires enterprise sales cycle and government cloud hosting.

### **5.3 Buyer vs User Separation**
An important distinction for product and marketing: the buyer and the user are usually different people.

|**Role**|**Who**|**What they care about**|
| :- | :- | :- |
|Economic buyer|Owner / CEO / GM|ROI, compliance, reducing payroll fraud|
|Day-to-day user (admin side)|HR Manager / Ops Lead / Office Manager|Ease of use, WhatsApp digests, exportable reports|
|End user|Employees (drivers, baristas, sales reps, back-office)|Fast check-in, fair treatment, points and rewards|

*GTM implication: sell ROI and compliance to the buyer; sell time savings and WhatsApp magic to the admin user; sell delight, fairness, and points to the end user.*


# **6. User Personas**
Four primary personas drive the Phase 1 design. Each persona is paired with quotes, goals, frustrations, and the key features that serve them.

### **6.1 Persona 1 — Khalid, the SME Owner**

|**Attribute**|**Value**|
| :- | :- |
|Role|Founder / Owner-operator of an SME|
|Age / Context|38, Saudi, married, runs a 22-person trading company in Riyadh|
|Tech comfort|Medium. Lives in WhatsApp. Uses Excel reluctantly.|
|Primary device|iPhone. Laptop once a week.|
|Goals|• Know who showed up without asking anyone • Eliminate payroll disputes • Stay Mudad / GOSI compliant|
|Frustrations|• Spreadsheets that nobody updates • HR sending him PDFs he never reads • Employees arguing about late arrivals|
|Quote|"I just want to see who's at work every morning without asking my office manager."|
|Must-have features|WhatsApp daily digest · Team dashboard · Leave approvals in one tap · Mudad-ready export|
|Nice-to-haves|Multi-branch view · Payroll forecast · Performance rankings|

### **6.2 Persona 2 — Noura, the HR Manager**

|**Attribute**|**Value**|
| :- | :- |
|Role|HR Manager / Office Manager (the admin user)|
|Age / Context|31, Saudi, has 3 years of HR experience in a mid-sized retail chain|
|Tech comfort|High for her age group. Comfortable with Jisr-like tools.|
|Primary device|Android phone + Windows laptop|
|Goals|• Reduce time spent on attendance admin from 6 hrs/week to < 30 min • Onboard new hires without printing paperwork • Produce compliance reports in minutes, not days|
|Frustrations|• Manual reconciliation of fingerprint machine + leave tracker + payroll • Chasing managers for timesheet approvals • Training new employees on a tool they won't use|
|Quote|"Every new hire should be able to check in on day one without me teaching them."|
|Must-have features|Scheduled Invitations · Team Report · Leave Management · Web dashboard · CSV/PDF export|
|Nice-to-haves|Bulk import · Org chart · Automated reminders · Policy templates|

### **6.3 Persona 3 — Ahmed, the Employee (Office-based)**

|**Attribute**|**Value**|
| :- | :- |
|Role|Sales representative in a 25-person company|
|Age / Context|27, Saudi, 3 years experience, works hybrid|
|Tech comfort|Very high. Instagram, TikTok, WhatsApp. Expects consumer-grade UX.|
|Primary device|iPhone (always within reach)|
|Goals|• Check in fast, anywhere, without fuss • Get recognition when he's on a streak • Know his standing vs the team|
|Frustrations|• Being treated like he can't be trusted • Slow or clunky workplace apps • Feeling invisible when he works hard|
|Quote|"Make it as fast as unlocking my phone — and if you're going to track me, make it worth something."|
|Must-have features|Biometric check-in · Journey Map · Points · Streaks · Leaderboard · Share aha moments|
|Nice-to-haves|Voice check-in · Apple Wallet badge · Peer recognition (kudos) · Rewards redemption|

### **6.4 Persona 4 — Faisal, the Field Employee (Warehouse / Retail)**

|**Attribute**|**Value**|
| :- | :- |
|Role|Warehouse supervisor in a logistics company|
|Age / Context|34, expat, long shifts, gloves on during work|
|Tech comfort|Medium. Uses WhatsApp and YouTube.|
|Primary device|Android budget phone|
|Goals|• Check in without removing gloves or fumbling with a fingerprint sensor • Get paid fairly for every hour worked • Not be late due to GPS failing indoors|
|Frustrations|• GPS says he's "outside the zone" when he's literally inside the warehouse • Fingerprint readers that don't recognize him • Losing points due to system errors|
|Quote|"When I'm on shift, I need it to just work — no arguments."|
|Must-have features|Voice check-in (works with gloves) · Beacon Device proximity · Face recognition · Manager-approved GPS mismatch recovery|
|Nice-to-haves|NFC tag check-in · Shift handover log · Multi-language (Arabic + English + Urdu)|


# **7. Key User Journeys**
Seven end-to-end journeys define the Phase 1 experience. Each is expanded with trigger, steps, emotional arc, and success signals.

### **7.1 Journey 1 — SME Owner Installs & Activates (Admin Path)**
*Trigger: Khalid clicks the WhatsApp CTA from the landing page / referral / Instagram ad.*

|**Step**|**Action**|**Expected Time**|**Emotional Beat**|
| :- | :- | :- | :- |
|1|Opens App Store / Play Store via QR or WhatsApp link|10s|Curious|
|2|Launches app → WorkForce welcome screen (4 value pillars)|5s|Oriented|
|3|Taps "Get Started" → Authentica one-tap SSO|8s|Impressed (no password)|
|4|Sets up company: name + GPS auto-detected office + 150m radius slider|40s|In control|
|5|Biometric privacy notice → Fingerprint enrollment (+50 pts)|30s|Trusting|
|6|Journey Map reveal: "3 of 12 milestones complete — +100 next"|5s|Hooked (Aha 0)|
|7|Taps big green "Check In" → 2-sec fingerprint → confetti|4s|DELIGHTED — AHA 1|
|8|Active Shift screen with live timer, 0 pts earned, 8-hour progress|—|Committed|
|9|(Later) taps Check Out → fingerprint → Shift Complete + points earned|6s|Rewarded — AHA 2|
|10|Home unlocks dashboard. Prompted to add first employee.|10s|Ready to roll out|

### **7.2 Journey 2 — Employee First Check-in (Invited Path)**
*Trigger: Ahmed receives a scheduled in-app invitation the evening before his first shift.*

|**Step**|**Action**|**Emotional Beat**|
| :- | :- | :- |
|1|Push notification: "Welcome to the team! Set up your account in 2 minutes."|Included|
|2|Opens app → Authentica SSO pre-filled with his phone from invitation|Seamless|
|3|Journey Map reveal (8 milestones for employees) — Account Created +25 already earned|Already winning|
|4|Fingerprint enrollment → +50 pts → map updates in real-time|Progress|
|5|Optional: Face Recognition upgrade screen with anti-spoofing|Empowered choice|
|6|Next morning: arrives at office, app detects GPS in-zone, pulsing Check-in button|Ready|
|7|Taps Check-in → 2-sec biometric → +100 pts → confetti → "First Check-in!" milestone|DELIGHTED|
|8|Active Shift card on home. Streak counter starts at 1d.|Proud|

### **7.3 Journey 3 — Triple Biometric Aha Moment**
*Trigger: Employee has enrolled fingerprint + face. Nudge appears on home: "2 of 3 methods enabled — finish all 3 for +30 pts."*

1. User taps nudge → Voice Recognition setup screen with phrase "My voice is my passport — check me in"
1. Taps mic → 10-second recording → processing → success
1. Full-screen AHA MOMENT modal: "Full Security Unlocked! +30 points"
1. Share button visible (optional social share to Twitter/X / WhatsApp status)
1. "Keep going →" returns to Journey Map with a new Bronze badge tier

*This journey is central to the gamification spine and is also a distribution loop — every share = free referral exposure.*

### **7.4 Journey 4 — Manager Daily Digest on WhatsApp**
*Trigger: Weekday 09:00 AM. System runs nightly aggregation and pushes digest to WhatsApp.*

|**Step**|**What happens**|**Where**|
| :- | :- | :- |
|1|Scheduled job compiles yesterday's attendance (or same-day by send time)|Backend|
|2|Digest template rendered in Arabic (default) or English|Backend|
|3|Delivered via WhatsApp Business API as a native message|WhatsApp|
|4|Manager taps message → opens an interactive digest view (in-app deep link)|App|
|5|Quick actions: Approve leave, Flag late, Send kudos|App|

*Sample digest copy (AR): "صباح الخير خالد! 👋 اليوم 18 من 22 حضروا في الوقت. متأخرين: 2 · غياب: 1 · بطل الأسبوع: نورة 🔥 5 أيام متتالية"*

### **7.5 Journey 5 — Early Check-out Detection**
*Trigger: Employee checks out <30 minutes after check-in.*

1. Check-out screen shows warning banner: "You've been checked in for less than 30 minutes — an early check-out notice will be recorded."
1. Fingerprint verification still required
1. If confirmed: shift logged with early-checkout flag
1. Manager sees the flag in the next digest and in the web dashboard team view
1. Employee is NOT penalized in points, but the event is audit-logged

### **7.6 Journey 6 — GPS Mismatch Recovery**
*Trigger: Employee tries to check in outside the geofence radius.*

1. App blocks check-in with empathic copy: "You're 420m from the office zone. Submit for manager approval?"
1. User taps "Submit for approval" → captures selfie + optional note
1. Approval card lands in manager's inbox within seconds + push notification
1. Manager taps Approve/Reject in-app or via WhatsApp quick reply
1. If approved: check-in recorded with "Approved Remote" tag; if rejected: attendance flagged

### **7.7 Journey 7 — HR Schedules Batch Invitations**
*Trigger: Noura is onboarding 5 new hires joining next Sunday.*

1. Opens Team → Schedule Invitation
1. Creates invitation: Full Name · Phone/Email · Role · Department · Shift Time
1. Selects delivery channel: In-app (push) or Email
1. Sets Send-at date/time (e.g., Saturday 1:00 PM)
1. Customizes message template (pre-filled in Arabic by default)
1. Repeats for each hire OR bulk CSV upload
1. Invitations dispatch automatically at the scheduled time; tracking view shows delivered/opened/activated


# **8. User Stories & Epics**
Stories follow the standard format: As a <persona>, I want <capability>, so that <benefit>. Grouped by epic. Each story is linked to one or more Functional Requirements (FR-XX) in Part III.

### **8.1 Epic — Onboarding & Activation**

|**ID**|**Story**|**Priority**|**Linked FR**|
| :- | :- | :- | :- |
|US-01|As Khalid, I want to sign up with one tap using Authentica so I don't have to create another password.|Must|FR-02|
|US-02|As Khalid, I want the app to auto-detect my office location so setup takes under 60 seconds.|Must|FR-05|
|US-03|As Khalid, I want a clear privacy promise before any biometric is captured so I can trust this with my team.|Must|FR-06|
|US-04|As Ahmed, I want to see my progress on a Journey Map from minute one so I know what to do next.|Must|FR-04|
|US-05|As Noura, I want to invite employees via a scheduled message so they're ready on day one.|Must|FR-21|

### **8.2 Epic — Biometric Check-in / Check-out**

|**ID**|**Story**|**Priority**|**Linked FR**|
| :- | :- | :- | :- |
|US-06|As Ahmed, I want to check in with my fingerprint in under 2 seconds.|Must|FR-07, FR-08|
|US-07|As Faisal, I want to check in with my voice because I wear gloves on shift.|Must|FR-07|
|US-08|As any employee, I want face recognition with anti-spoofing so no one can check in as me with my photo.|Must|FR-07|
|US-09|As Ahmed, I want confetti the first time I check in because it should feel like a win.|Must|FR-08|
|US-10|As Ahmed, I want to see my shift timer ticking on the home screen during my shift.|Must|FR-22|
|US-11|As any employee, I want to be warned if I'm checking out too early so I don't do it accidentally.|Must|FR-23|
|US-12|As Khalid, I want to use the optional Beacon for my warehouse staff since GPS is unreliable indoors.|Should|FR-27|

### **8.3 Epic — Gamification & Engagement**

|**ID**|**Story**|**Priority**|**Linked FR**|
| :- | :- | :- | :- |
|US-13|As Ahmed, I want to earn points for every on-time shift and see my streak grow.|Must|FR-13|
|US-14|As Ahmed, I want a full-screen aha moment when I unlock all 3 biometrics because it makes me feel recognized.|Must|FR-24|
|US-15|As Ahmed, I want a leaderboard that shows initials only so I can compete fairly without public shaming.|Must|FR-25|
|US-16|As Ahmed, I want to share my badges to WhatsApp Status so my friends see what I've earned.|Should|FR-26|
|US-17|As Noura, I want to see a team leaderboard so I can recognize top performers in our weekly all-hands.|Should|FR-25|
|US-18|As Ahmed, I want to spend my Balance Points in a rewards store.|Nice|FR-34 (Phase 2)|

### **8.4 Epic — Manager Tooling**

|**ID**|**Story**|**Priority**|**Linked FR**|
| :- | :- | :- | :- |
|US-19|As Khalid, I want a WhatsApp digest every weekday morning so I know the state of my team without opening the app.|Must|FR-30|
|US-20|As Noura, I want to approve leave requests in one tap from my inbox.|Must|FR-11|
|US-21|As Khalid, I want to see a GPS mismatch flagged immediately so I can decide before payroll closes.|Must|FR-29|
|US-22|As Noura, I want to export monthly attendance as a Mudad-ready CSV so compliance is a 2-click task.|Must|FR-31|
|US-23|As Noura, I want a web dashboard that mirrors the mobile data but is optimized for weekly reviews.|Must|FR-12|
|US-24|As Noura, I want to bulk-invite employees from a CSV so I can onboard a team of 30 in under 15 minutes.|Should|FR-21|

### **8.5 Epic — Trust, Compliance & Controls**

|**ID**|**Story**|**Priority**|**Linked FR**|
| :- | :- | :- | :- |
|US-25|As Khalid, I want biometric data stored on-device only so it can never be stolen from our servers.|Must|FR-06, FR-32|
|US-26|As a regulator, I want an immutable audit log of every check-in/out, approval, and change.|Must|FR-33|
|US-27|As Khalid, I want to delete all data for a departing employee so we remain PDPL compliant.|Must|FR-32|
|US-28|As Noura, I want role-based permissions (Admin, Manager, Employee, Viewer).|Must|FR-35|
|US-29|As Khalid, I want a data residency guarantee that everything stays in KSA.|Must|FR-32|

### **8.6 Story Sizing & Sprint Planning (Reference)**
High-level effort estimate for Phase 1 build (3 mobile devs, 2 backend, 1 designer, 1 QA):

|**Epic**|**Stories**|**Sprint Weight**|**Target Sprint**|
| :- | :- | :- | :- |
|Onboarding & Activation|5|13 pts|S1–S2|
|Biometric Check-in/out|7|21 pts|S2–S4|
|Gamification & Engagement|6|13 pts|S3–S5|
|Manager Tooling|6|21 pts|S4–S6|
|Trust, Compliance & Controls|5|13 pts|S1–S6 (cross-cutting)|
|Total MVP|29|81 pts|6 sprints = 12 weeks|



**PART III**

**Product Requirements**

*What the product must do, how it must feel, and where the system boundaries sit.*


# **9. Product Scope**
### **9.1 In-Scope (Phase 1 — WorkForce MVP)**

|**Capability**|**Included Phase 1**|
| :- | :- |
|Biometric attendance — fingerprint, face (with anti-spoofing), voice|Yes|
|GPS-based geofencing + mismatch approval flow|Yes|
|Optional Beacon Device integration (BLE proximity)|Yes (as opt-in add-on)|
|Gamified Journey Map (Admin: 12 milestones, Employee: 8)|Yes|
|Points system (Balance + Total), streaks, badges, leaderboard|Yes|
|Full-screen Aha Moment celebrations|Yes|
|Scheduled batch invitations (in-app + email)|Yes|
|Shift tracking with early-checkout detection|Yes|
|WhatsApp daily/weekly performance digests|Yes|
|Leave & excuse requests with one-tap approvals|Yes (4 types: Annual, Sick, Official, Excuse)|
|Personal daily report + team report + web dashboard|Yes|
|Role-based access (Admin, Manager, Employee, Viewer)|Yes|
|Bilingual AR/EN with RTL/LTR auto-detection|Yes|
|Data residency in KSA + PDPL compliance + audit log|Yes|
|CSV/PDF exports for Mudad / GOSI reporting readiness|Yes|
|Rewards marketplace (redemption, catalog)|Phase 2|
|Task management module|Phase 2|
|Performance evaluation module|Phase 2|
|Payroll integration (WPS, Mudad, GOSI)|Phase 2|
|Conversational AI (WhatsApp/Telegram agent)|Phase 2|
|Multi-branch management|Phase 2|
|Learning & Development, Engagement surveys, Recognition wall|Phase 3|

### **9.2 Explicitly Out of Scope (Phase 1)**
- Full payroll processing (Phase 2 via Mudad / WPS integration)
- Performance review cycles and 360° feedback (Phase 2)
- Learning management, courses, certifications (Phase 3)
- Applicant tracking / recruitment (not planned — partner with Qureos / HireRight)
- Native support for government cloud (ministries, semi-gov) — Phase 3 enterprise
- Hardware kiosk / tablet check-in mode (Phase 2 — BYO tablet + NFC)
- Integration with third-party biometric devices (e.g., ZKTeco) — not pursued; mobile-first is the product wedge

### **9.3 Assumptions**
- Employees have their own smartphones. Shared-device mode is Phase 2.
- KSA data residency is provided by GCP me-central2 (Damman) region.
- Authentica SSO is operational and stable by BRD freeze date.
- WhatsApp Business API access is provisioned via Meta-approved BSP (business solution provider).
- Apple App Store and Google Play Store approvals are achievable within 4 weeks of first build submission.
- Arabic content authored by native speaker; QA'd by 2 Saudi native reviewers before release.

### **9.4 Dependencies**

|**Dependency**|**Owner**|**Due Before**|
| :- | :- | :- |
|Authentica SDK (v2.3+)|Platform team|Sprint 1|
|WhatsApp BSP onboarding + template approvals|GTM|Sprint 4|
|GCP me-central2 KSA tenant provisioning|Infra|Sprint 1|
|Beacon firmware v1.0 + manufacturer partner signed|Hardware ops|Sprint 5|
|Mudad API sandbox credentials|Compliance|Sprint 6 (Phase 2 prep)|
|Arabic localization QA pool (min 2 Saudi native speakers)|Product|Sprint 3|
|App Store developer accounts (iOS + Android)|Legal/Finance|Pre-Sprint 1|


# **10. Functional Requirements**
Functional requirements are grouped into ten modules. Each FR specifies the requirement, priority (MoSCoW), acceptance criteria summary, and related screens. Full acceptance criteria templates are in Appendix D.

|<p>**Priority legend**</p><p>Must — required for MVP launch; without it, the product cannot ship.</p><p>Should — important; built in Phase 1 if timeline allows; otherwise Sprint 7 fast-follow.</p><p>Could — valuable; Phase 2 candidate.</p><p>Won't — acknowledged but not planned for this phase.</p>|
| :- |


## **Module A — Acquisition & Onboarding**
### **FR-A.01 — Landing Page (Web)**
Public marketing page that converts cold traffic to App Store installs.

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Animated bilingual (AR default) hero featuring the product tagline "Smart Attendance, Simplified" in Arabic and English, 4 value pillars (Clock in from anywhere / Your identity is your key / Earn points / Track progress), 1-minute demo video, trust badges (Authentica, GDPR, PDPL), social proof, FAQ, and a primary WhatsApp CTA ("Start in WhatsApp" — wa.me link).|
|Key components|Hero · Offer banner ("1 month free for first 10 users") · Features · How-it-works · Screenshots gallery · Pricing (hidden — replaced with scarcity offer) · Testimonials · FAQ · Final CTA|
|Acceptance criteria|LCP < 2.5s · AR RTL + EN LTR layouts pixel-perfect · WhatsApp CTA tracking fires correctly · App Store / Play Store smart redirects based on device · WCAG AA contrast|
|Related screens|Landing (v4 built)|

### **FR-A.02 — App Welcome & Value Pillars**
First screen on app launch for unauthenticated users.

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Fingerprint icon + product name "WorkForce" + tagline "Smart Attendance, Simplified." Four value pillar cards in a 2×2 grid: (1) Clock in from anywhere, instantly; (2) Your identity is your key — no buddy punching; (3) Earn points for every on-time shift; (4) Track your progress from day one. Primary CTA "Get Started →" and secondary "See it in action — 1 min demo".|
|Behavior|Tapping "Get Started" routes to Authentica SSO (FR-B.01). Demo opens in-app video overlay. Fine print links to ToS and Privacy Policy.|
|Acceptance criteria|Loads in < 1.2s on mid-range Android · AR/EN language auto-detected from OS · Respects reduced-motion OS setting · Tap targets ≥ 44×44pt|
|Related screens|Image 14|

### **FR-A.03 — Role Detection & Branching**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|After Authentica SSO, the system determines if the user is (a) the first user for the company (→ Admin onboarding path with company setup) or (b) an invitee (→ Employee onboarding path, skipping company setup).|
|Branching logic|If phone/email matches a pending Scheduled Invitation → Employee path; else → Admin path.|
|Acceptance criteria|Role detection happens server-side in < 400 ms · Employee path shows 8-milestone Journey Map · Admin path shows 12-milestone Journey Map|


## **Module B — Authentication & Company Setup**
### **FR-B.01 — Authentica One-Tap SSO**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Passwordless enterprise SSO powered by Authentica. One-tap button opens Authentica flow, returns signed JWT. Screen displays trust badges: "256-bit encrypted", "Zero knowledge", "GDPR compliant". Footer: "Secured by Authentica · Enterprise SSO".|
|Fallback|If Authentica unavailable, offer manual sign-up: email/phone + OTP + optional company code.|
|Security|Tokens stored in iOS Keychain / Android Keystore. 30-day refresh token rotation.|
|Acceptance criteria|Auth round-trip < 1.5s · OTP fallback works offline for 10 min · No password ever entered on first-time use|
|Related screens|Image 13|

### **FR-B.02 — Company Setup (Admin Path, Step 1 of 2)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Admin enters Company Name. System auto-detects office location via device GPS on arrival of the setup screen. A map card shows the detected coordinates with a pin, concentric radius circles (50m / 150m / 500m visualized), and an "Auto-detected" badge. Copy reads: "[District name] — employees must be within this zone to check in."|
|Radius slider|Discrete steps at 50, 100, 150, 200, 300, 500 meters. Default 150m. Slider shows radius value dynamically as it moves.|
|Fallback|If GPS permission denied: inline prompt to grant; if denied twice, manual address entry + Google Places API lookup.|
|CTA|"This is my office ✓" advances to Step 2 (Biometric privacy notice → Fingerprint enrollment).|
|Acceptance criteria|GPS auto-detect succeeds within 4 seconds · Map tile renders at 60 fps · Radius change updates preview instantly · Works offline for up to 5 min using cached tiles|
|Related screens|Image 12|

### **FR-B.03 — Company Setup (Step 2 — Timezone & Work Week)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Auto-detect timezone (default Asia/Riyadh). Admin selects work-week pattern: (a) Sun–Thu (KSA standard), (b) Mon–Fri, (c) custom. Selects default shift template: Morning (9 AM–5 PM), Evening (2 PM–10 PM), or custom.|
|Acceptance criteria|Saudi weekend (Fri/Sat) is default · Shift templates seed the Shift Management module|

### **FR-B.04 — Company Code (Employee Joining Flow)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Each company is assigned a 6-character alphanumeric code on setup (e.g., "AL-NOOR-7824"). Employees who were NOT pre-invited can join by entering this code during sign-up. Admin can regenerate the code with password + 2FA confirmation (changes are audit-logged).|
|Acceptance criteria|Code is case-insensitive · Collision-proof (uniqueness check at generation) · Manual change requires explicit warning modal|


## **Module C — Biometric Enrollment & Security**
### **FR-C.01 — Biometric Privacy Notice**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Full-screen promise shown BEFORE any biometric is collected. Includes: shield icon + "Your identity is yours" heading. Three bullet guarantees: (1) Encrypted on-device only · (2) Never shared with servers or third parties · (3) Deletable anytime in Profile settings. Links to full Privacy Policy. CTA: "I understand — continue".|
|Acceptance criteria|Cannot be skipped · Consent timestamp + version is audit-logged · Re-shown on Privacy Policy version change|

### **FR-C.02 — Fingerprint Enrollment**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Uses OS-native biometric APIs (iOS Touch ID / Android BiometricPrompt). Animated fingerprint icon in a soft circle. Progress bar top with percentage. Copy: "Keep Your Finger Still — place and hold your finger on the sensor until scanning is complete." Small secondary link: "Set up later".|
|Points|+50 pts on successful enrollment (Journey Map milestone)|
|Fallback|If device has no fingerprint hardware, skip to Face Recognition (FR-C.03).|
|Acceptance criteria|Enrollment completes in < 8s · Error states (dirty sensor, retry) are localized · No biometric template ever leaves the device|
|Related screens|Image 11|

### **FR-C.03 — Face Recognition Enrollment**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|OS-native Face ID (iOS) OR custom face enrollment SDK on Android (e.g., Regula, Veriff, or ML Kit + liveness). Must include anti-spoofing (liveness detection).|
|Liveness methods|Active: user prompted to blink or turn head slightly. Passive: analysis of micro-movements and texture.|
|Points|+50 pts · Smile bonus +5 pts (gamification flourish — only biometric that earns a smile bonus)|
|Benefits copy|"Faster check-in" · "Anti-spoofing" · "Hands-free instant unlock"|
|Acceptance criteria|Anti-spoofing rejects 99%+ of printed photos and screen replays · Enrollment in < 10s · Template stored on-device in secure enclave|
|Related screens|Image 9|

### **FR-C.04 — Voice Recognition Enrollment**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Text-dependent voiceprint enrollment. User says the phrase "My voice is my passport — check me in" (English) or "صوتي هو مفتاحي — سجّلني حضور" (Arabic) for 10 seconds. Animated waveform displays during recording. Tap-to-start-stop mic button.|
|Benefits copy|"Speak to check in" · "Unique voiceprint match" · "Works while wearing gloves"|
|Points|+50 pts on successful enrollment|
|Fallback|If noise floor too high: retry with ambient noise warning.|
|Acceptance criteria|Voiceprint recognition FAR < 1% · Works on 3G latency · Template on-device only · User can delete and re-enroll anytime|
|Related screens|Images 10, 16|

### **FR-C.05 — Multi-Biometric Upgrade Screen**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Shown after fingerprint enrollment. Header: "Enhance Security — Optional". Two cards side-by-side: Face Recognition (blue/primary) and Voice Recognition (orange/accent). Each card shows icon + benefits + "Set Up" CTA. Footer note: "Your fingerprint is already active. Adding a second method means you can use either one to check in." Bottom link: "Skip for now →".|
|Acceptance criteria|Cards visually distinct by color · Progress persists — user can return and enroll remaining method later from Profile|
|Related screens|Image 9|

### **FR-C.06 — Full Security Aha Moment (Triple Biometric)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|When user enrolls all three biometrics (fingerprint + face + voice), a full-screen modal appears: 3-second auto-dismiss countdown, gold shield icon, "AHA MOMENT" pre-label, "Full Security Unlocked" headline, "+30 points" animation, badge ("Full Security Unlocked 🛡️ +30"), and personalized message: "Way to go, [First Name]! Triple-layer security activated! Fingerprint, face, and voice — you're locked in."|
|Actions|"Share" button (opens OS share sheet with badge image) · "Keep going →" returns to Journey Map|
|Gamification|Immediately promotes user from Starter → Bronze badge tier.|
|Acceptance criteria|Triggers only once per user · Share card includes referral code · Badge tier update visible in home header within 2s|
|Related screens|Image 17|

### **FR-C.07 — Biometric Management (Profile)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Profile section "Biometric Security" lists all three methods with status (Active / Not set up). User can re-enroll, disable, or delete each method independently. Deletion requires Authentica re-auth.|
|Constraint|At least ONE biometric must remain active; disabling the last method forces user to re-enroll or use manual OTP fallback.|
|Related screens|Image 19|


## **Module D — Attendance (Check-in / Check-out / Shifts)**
### **FR-D.01 — Check-In Action**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Primary CTA on home screen. Large, pulsing green button with check-in icon. On tap: (1) verify location (GPS inside geofence OR Beacon proximity match); (2) prompt chosen biometric (user's default or most recently used); (3) verify in < 2s; (4) log shift start; (5) show full-screen confetti on FIRST check-in ever; (6) transition home to "Active Shift" state.|
|Verification flow|Location check first (passes or triggers GPS Mismatch flow FR-F.03) → biometric prompt → shift start → success animation|
|Points|First check-in ever: +100 pts · Every on-time check-in: +10 pts · Early bird (15 min before shift): +5 bonus|
|Acceptance criteria|End-to-end check-in time ≤ 3 seconds · Works offline (queues for sync) · Haptic feedback on success|
|Related screens|Images 5, 8|

### **FR-D.02 — Active Shift State**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Home screen transforms into Active Shift view: "Active Shift" green badge + shift name ("Morning Shift"). Big time-elapsed card with live counter in bold (e.g., "2h 18m") and a progress bar ("of 8-hour shift"). Three stat tiles: Points earned · Total check-ins today · Total points (lifetime). Shift Details card: Start time, Location. Primary CTA: red "Check Out" button. Secondary: "Go to Homepage".|
|Live behavior|Counter updates every minute. Progress bar animates smoothly. Stats refresh on app foreground.|
|Acceptance criteria|No drift >10s over 8 hours · Memory footprint < 80MB during active state · Battery impact < 3% per shift|
|Related screens|Image 8|

### **FR-D.03 — Check-Out Action**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Red "Check Out" button. On tap: shows confirmation screen with shift info card ("ENDING SHIFT — Morning Shift · Started at [time] · Duration so far: [Nm] · ~[X] points earned"). Fingerprint verification required to confirm. Cancel link returns to Active Shift.|
|Acceptance criteria|Cannot accidentally check out (must explicitly confirm + biometric) · Shift summary accurate to the minute · Check-out triggers shift-complete flow|
|Related screens|Image 7|

### **FR-D.04 — Early Check-Out Detection (NEW)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|If user attempts check-out within 30 minutes of check-in, the Check-Out screen shows a warning banner: ⚠️ "You've been checked in for less than 30 minutes — an early check-out notice will be recorded." User can still proceed (biometric required), but the event is flagged.|
|Flagging|Shift record includes earlyCheckout: true. Appears in manager dashboard team view and in WhatsApp digest as an item to acknowledge. Employee receives zero points for the shift.|
|Threshold configurability|Admin can change threshold (15 / 30 / 60 min) in Company Settings.|
|Acceptance criteria|Warning copy is clear and non-punitive · Audit log captures the event with reason-code field (optional user-entered note)|
|Related screens|Image 7|

### **FR-D.05 — Shift Complete Screen**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Full-screen success state. Green check icon. "Shift Complete!" headline + "[Shift Name] — Great work!" subtitle. Two top stat tiles: Points Earned (highlighted) + Duration. Shift Summary card: Check-in time, Check-out time, Verification method (Fingerprint / Face / Voice), Total points (lifetime). CTAs: Primary "Go to Homepage" · Secondary "Start Another Shift".|
|Celebration|On FIRST shift complete ever: this is Aha Moment 2 — confetti + character celebration + prompt to share achievement.|
|Personal report|Shift Complete data is automatically saved as the user's Personal Daily Report (FR-G.01).|
|Related screens|Image 6|

### **FR-D.06 — Shift Types & Templates**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Admin defines shift types at company level: e.g., Morning (9:00–17:00), Evening (14:00–22:00), Night (22:00–06:00), Half-day (9:00–13:00). Each shift has default duration and grace period (e.g., 10 min before considered 'late').|
|Assignment|Employees assigned to a default shift during invitation (Schedule Invitation FR-F.01). Can be reassigned by admin anytime.|
|Acceptance criteria|Shift boundary crossing (night shifts) correctly handles date change · Ramadan mode toggle reduces all shifts by 2 hours (Phase 1.5 nice-to-have)|

### **FR-D.07 — Dashboard Lock State**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Until a user completes their first full shift, the Dashboard tab shows a locked state: lock icon, "Your dashboard unlocks after your first shift", copy "Check in and complete a full shift to start tracking your stats, history, and team progress.", CTA: "→ Go check in".|
|Rationale|Forces value delivery (first shift) before revealing complex UI — reduces overwhelm, sharpens activation funnel.|
|Acceptance criteria|Unlock triggers exactly once (first shift complete event) · Post-unlock, dashboard is instantly available with populated data|
|Related screens|Image 5|

### **FR-D.08 — Offline Check-in Queue**

|**Field**|**Value**|
| :- | :- |
|Priority|Should|
|Description|If network is unavailable at check-in time: biometric still verifies locally, check-in stored in local encrypted queue, UI shows "Pending sync" indicator. When connectivity returns, queued events sync with original timestamps.|
|Acceptance criteria|Queue survives app restart · Max queue size 50 events · Conflict resolution favors earlier-timestamp on server|


## **Module E — Gamification & Engagement**
### **FR-E.01 — Journey Map (Gamified Onboarding)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Vertical milestone map that is the gamified spine of onboarding. Header: "Your Journey — [N] of [Total] milestones · [X]% complete" with a linear progress bar. Each milestone is a tappable card with icon, name, points value, description, status (✓ completed / ● current / ○ locked). Current milestone pulses. Completed milestones show checkmark + highlighted line connecting to next.|
|Admin Journey (12 milestones)|1\. Account Created (+25) · 2. Login via Authentica (+25) · 3. Fingerprint Registered (+50) · 4. Enhance Security (+30 ·Aha) · 5. Location Access (+25) · 6. First Check-In (+100) · 7. Add Team Members (+75) · 8. Connect Beacon Device (+100) · 9. First Team Report (+150) · 10. Weekly Digest Setup (+50) · 11. 5-Day Streak (+150) · 12. Points Master (+300)|
|Employee Journey (8 milestones)|1\. Account Created (+25) · 2. Login via Authentica (+25) · 3. Fingerprint Registered (+50) · 4. First Check-in (+100) · 5. 5-Day Streak (+150) · 6. Biometric Pro (+75) · 7. Team Player — 10 shifts this month (+200) · 8. Points Master — 2000 pts (+300)|
|Acceptance criteria|Map scrolls smoothly · Milestone unlock is live (no refresh needed) · Coming-Soon Phase 2 milestones dimmed with lock icon · Nav-bar badge shows unread milestones|
|Related screens|Images 4, 15, 18|

### **FR-E.02 — Points Economy**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Two-tier points system: Balance (spendable) + Total (lifetime).|
|Balance Points|Earned from daily actions (check-ins, on-time bonuses, streaks, aha moments). Spendable in the Rewards Marketplace (Phase 2). Decay rule: non-redeemed balance expires after 12 months to drive engagement.|
|Total Points|Lifetime cumulative. Never decays. Used for badge tier progression (Starter → Bronze → Silver → Gold → Platinum).|
|Badge tiers|Starter (0–499) · Bronze (500–1999) · Silver (2000–4999) · Gold (5000–9999) · Platinum (10000+)|
|Daily earning rules|On-time check-in: +10 · On-time check-out: +5 · Early bird (15+ min early): +5 · Streak day (consecutive): +5 × streak day (capped at +50/day) · Kudos received from peer: +10 (Phase 2)|
|Anti-gaming|Max 80 points per day from attendance. Rapid check-in/out within threshold doesn't earn points.|
|Related screens|Images 15, 18, 19|

### **FR-E.03 — Streaks**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Streak = consecutive days with at least one on-time check-in. Visible on home header with flame icon (e.g., "🔥 5d"). Streak breakage is forgiving: one "save" per month if user checked in after threshold but made effort.|
|Streak celebrations|3-day, 5-day, 10-day, 20-day, 30-day auto-celebration notifications. 30-day = "Streak Champion" badge.|
|Freeze feature (Phase 2)|Admin can grant streak freezes for approved leave days so employees don't lose streaks due to legitimate absence.|

### **FR-E.04 — Leaderboard**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Header: "Leaderboard — Resets in [N] days". Top tabs: Individual / Team. Secondary filter chips: This Week / This Month / All Time. Top 3 podium (#2 left, #1 center, #3 right) with initials avatars, name, department, points. Ranked list below with rank number, initials circle, name, department, streak (fire icon + days), points. Current user row visually highlighted with primary-color border. Bottom bar persists showing current user's rank + streak.|
|Privacy|Rows show INITIALS only (never full faces) to prevent public shaming. Full name + department are fine — these are visible already in daily operations.|
|Team view|Aggregates points per department. Useful for ops vs engineering rivalry.|
|Reset cadence|Weekly resets Monday 00:00 local. Monthly resets 1st of month. All-Time never resets.|
|Acceptance criteria|Renders 50 rows in < 400ms · Pull-to-refresh · No notification sent when user drops in rank (dignity rule)|
|Related screens|Image 3|

### **FR-E.05 — Aha Moments Framework**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Full-screen celebration modal pattern reused across the product. Anatomy: 3-second auto-dismiss timer · icon in circle · small pre-label ("AHA MOMENT") · bold headline · animated points (+N) · badge chip · personalized message with user's first name · Share button + Keep going button.|
|Aha moments in Phase 1|(1) First biometric check-in (FR-D.01) — default onboarding aha · (2) First shift complete (FR-D.05) — delivers daily report value · (3) Full Security Unlocked (FR-C.06) — triple biometric · (4) 5-Day Streak — habit formation · (5) Team Player (10 shifts) — behavioral reinforcement|
|Share behavior|Tap Share → OS share sheet with pre-generated badge image + pre-filled copy: "I just unlocked [Badge Name] on avaiLo WorkForce! 🎉 [referral link]"|
|Related screens|Image 17|

### **FR-E.06 — Character & Voice**

|**Field**|**Value**|
| :- | :- |
|Priority|Should|
|Description|A friendly guide character (Phase 1: an abstract shape or simple mascot; Phase 2: named character with AR personality) appears at key moments: onboarding welcome, first check-in celebration, stall nudges. Voice is warm, informal, Saudi-dialect Arabic by default.|
|Sample copy (AR)|"يا هلا خالد! جاهزين نبدأ؟" (Welcome, Khalid! Ready to start?)|
|Constraint|Never condescending · Never excessively cute · Never uses English mid-sentence in AR mode|

### **FR-E.07 — Share & Viral Loops**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Share buttons present on aha moments, badge unlocks, and milestone completions. Generated image includes badge, user's first name, company logo, and referral code. Deep link opens App Store for non-users or directly to the app for existing users.|
|Referral reward|Referrer: +50 pts on referee activation. Referee: +25 pts welcome bonus. Tracked in Profile → Referrals.|
|Acceptance criteria|Image generation < 1.5s · Deep links work cross-platform · Referral attribution accurate within 1% error|


## **Module F — Team Management (Invitations, Leave, Approvals)**
### **FR-F.01 — Scheduled Invitations (NEW)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Admin/HR can invite a new employee with a scheduled delivery. Form fields: Recipient (Full name, Phone or email), Role (text or dropdown: Team Member, Manager, Admin), Department (dropdown), Shift time (picker). Channel selector: In-app (push) or Email. Send-at: date + time picker (defaults to "now"). Message template: pre-filled Arabic editable body.|
|Bulk mode|CSV upload with template download. Columns: full\_name, phone\_or\_email, role, department, shift\_time, send\_at. Max 200 rows per upload.|
|Tracking|Each invitation has status: Scheduled → Sent → Delivered → Opened → Activated.|
|Acceptance criteria|Scheduled jobs fire within ±60 seconds of target · Bulk upload validates and shows row-level errors before scheduling · Duplicate detection on phone/email|
|Related screens|Image 2|

### **FR-F.02 — Employee Directory**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Searchable list of all active employees. Each row shows avatar (initials or enrolled face thumbnail), full name, department, role, status pill (Active / Invited / Pending Approval / Suspended). Tap row → Employee detail view with attendance history, leave balance, points, recent shifts.|
|Actions|Admin can: edit role/department · change shift · reset biometrics · suspend · delete (with audit)|
|Acceptance criteria|List virtualizes for 500+ rows · Filters by department, status, shift · Search by name or employee ID|

### **FR-F.03 — GPS Mismatch Approval Flow**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|When employee attempts check-in outside geofence: app blocks check-in, shows empathic copy ("You're [X]m from the office zone"), offers "Submit for approval". User captures optional selfie + reason note. Request sent to manager inbox + push + WhatsApp.|
|Manager approval|Approve / Reject in-app (tap + optional note) OR via WhatsApp quick reply buttons. Approved check-ins tagged "Remote Approved"; rejected shifts record as absent.|
|Acceptance criteria|Approval decision reaches employee app in < 5s via push · Decision is audit-logged · WhatsApp quick reply uses interactive button templates|

### **FR-F.04 — Leave & Excuse Requests**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Four request types: Annual Leave, Sick Leave, Official Leave (maternity, Hajj, Iddah), Excuse (short partial-day leave).|
|Employee flow|Submit request: type · start/end date · reason · optional attachment (medical certificate for sick leave). Sees current leave balance inline.|
|Manager flow|Requests appear in Inbox + push + WhatsApp digest. One-tap Approve / Reject with optional note. Bulk approve supported. Decisions sync to employee's personal history.|
|Balance tracking|Annual = 21 days/year (KSA labor law) auto-accrued · Sick = 30 days at full pay (KSA law) · Others configurable by admin.|
|Acceptance criteria|Overlapping leave requests flagged · Balance deduction atomic on approval · Employee receives push + digest entry on decision|

### **FR-F.05 — Approvals Inbox (Manager)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Single unified inbox aggregating: GPS mismatch requests · Leave requests · Excuse requests · Employee signup approvals (if manual-approval mode). Each card shows employee avatar, type, summary, timestamp. Swipe actions: Approve (right) / Reject (left).|
|Filters|All / Pending / Approved / Rejected / By type|
|Acceptance criteria|Empty state has a clear CTA · Decisions propagate in < 2s · Badge count in tab bar for pending items|


## **Module G — Dashboard & Reporting**
### **FR-G.01 — Personal Daily Report**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Auto-generated after each completed shift. Contains: check-in time, check-out time, total hours, points earned, streak day, verification method(s) used, location of check-in/out, any flags (late / early checkout / approved remote).|
|Presentation|Shift Complete screen (FR-D.05) is the first view; then persisted as a historical entry in Profile → My History.|
|Sharing|Employee can export personal monthly report as PDF (proof of attendance for visa renewals, etc.)|

### **FR-G.02 — Team Dashboard (Mobile)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Manager's primary operational view. Summary tiles at top: In · Absent · Late · On Leave. Below: live employee list with face photo (if enrolled) or initials, name, department, status badge (Present · Late 15m · Absent · On Leave · Awaiting check-in). Pull-to-refresh. Filters: department, shift, status.|
|Live behavior|Updates in real-time via WebSocket as employees check in. Haptic ping when someone checks in (optional, admin toggle).|
|Acceptance criteria|Renders 100 employees in < 500ms · Memoized to avoid re-render storms · Offline: last-cached state + "Showing cached data" banner|

### **FR-G.03 — Web Dashboard**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Web application for admins/managers. Modeled as a richer version of the mobile dashboard, optimized for weekly review and compliance workflows. Uses React + Recharts.|
|Sections|(1) Overview (KPIs, attendance rate, on-time rate, top/bottom performers) · (2) Team view (employee roster with filters and bulk actions) · (3) Reports (customizable date range, department slice, CSV/PDF export) · (4) Requests inbox · (5) Settings (company, shifts, roles, integrations, billing)|
|Unlock|Revealed to admin after first team report is generated (similar to mobile dashboard lock). Link sent via email + WhatsApp after activation.|
|Acceptance criteria|Works in Chrome, Safari, Edge (latest 2 versions) · Data loads < 2s for 100-employee team · Export CSV in Mudad-compatible schema|

### **FR-G.04 — Custom Reports & Exports**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Pre-built report templates: Monthly Attendance Summary · Late Arrivals · Absenteeism · Overtime (Phase 2) · Leave Utilization · Mudad/WPS-ready payroll input · GOSI-ready contribution summary.|
|Custom builder (Phase 2)|Drag-and-drop dimensions + measures + filters + viz type. For Phase 1: fixed templates only.|
|Formats|CSV (default), PDF, Excel (Phase 2)|
|Acceptance criteria|A 90-day, 50-employee attendance CSV export completes in < 3s · All timestamps in ISO 8601 · Arabic headers in Arabic exports|


## **Module H — Notifications & Digests**
### **FR-H.01 — WhatsApp Performance Digest (NEW — Flagship)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Native WhatsApp delivery of attendance and performance summaries. Setup screen shows: toggle (Send me summaries On/Off), WhatsApp number field with country code, Frequency radio (Daily — every weekday morning / Weekly — Mondays, start of week), Send time chips (07:00 / 08:00 / 09:00 / 12:00 / 17:00), and "Send a preview now" test button.|
|Daily digest content (AR example)|"صباح الخير خالد 👋 اليوم 18 من 22 حضروا في الوقت. متأخرين: 2 · غياب: 1 · أعلى حضور هذا الأسبوع: نورة 🔥 5 أيام متتالية. شوف التفاصيل ← [deep link]"|
|Weekly digest content|Adds: week-over-week attendance rate trend, top 3 performers, late arrivals list, leave approvals pending count, and a recommendation (e.g., "3 employees haven't checked in since Thursday — consider reaching out").|
|Interactive elements|WhatsApp interactive buttons for quick actions: Approve pending leaves · Open dashboard · Send team kudos|
|Delivery|Via Meta-approved WhatsApp Business API BSP (e.g., Infobip, Unifonic, Twilio). Template-based messaging, pre-approved by Meta.|
|Recent summaries archive|In-app list showing the last 10 digests with delivery timestamp and open status.|
|Acceptance criteria|Deliverability > 98% · Preview sends within 5 seconds · Fall-back to push if WA delivery fails > 3 attempts · Deep links open correct in-app view|
|Related screens|Image 1|

### **FR-H.02 — Push Notifications**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|FCM (Android) + APNs (iOS). Notification categories: Shift reminders · Milestone celebrations · Approval requests · Team kudos (Phase 2) · Digest summaries · System alerts.|
|Stall nudges|24-hour nudge: "You haven't checked in today — [shift] starts at [time]" · 72-hour nudge: "We miss you — 3 days without a check-in" (respectful, non-shaming tone)|
|User preferences|Per-category toggles in Profile → Notifications. Quiet hours (default 22:00–06:00).|
|Acceptance criteria|Deep linking to relevant in-app screen · Respect OS-level Do Not Disturb · Max 3 non-critical pushes per day|

### **FR-H.03 — In-App Notification Inbox**

|**Field**|**Value**|
| :- | :- |
|Priority|Should|
|Description|Bell icon in header. Shows history of all notifications (push + system events). Unread count badge. Tap to view / mark-all-read.|

### **FR-H.04 — Admin System Alerts**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Email + in-app notifications for admin-level events: Billing issues · Failed integrations (e.g., WhatsApp BSP temporary outage) · Biometric template corruption on a device · Unusual activity (e.g., 3+ failed biometric attempts in 60s on the same account)|


## **Module I — Beacon Device Integration (NEW)**

|<p>**Strategic differentiator**</p><p>The avaiLo Beacon is a branded Bluetooth Low Energy (BLE) dongle shipped optionally to customers with indoor-heavy use cases (warehouses, multi-floor offices, retail). It delivers metre-level presence accuracy where GPS fails indoors, without the security risks of Wi-Fi MAC-based detection. It is the hardware moat that no SaaS-only competitor can replicate quickly.</p>|
| :- |

### **FR-I.01 — Beacon Device Specification**

|**Field**|**Value**|
| :- | :- |
|Priority|Should (Phase 1 for warehouse/retail ICPs)|
|Hardware spec|BLE 5.0 dongle · USB-C power (or CR2477 battery — 2-year life) · iBeacon + Eddystone protocols · 30m indoor range · rated IP54|
|Pricing|Sold at cost + 10%: ~SAR 120/unit · bundled free for Business tier (≥ 51 employees)|
|Provisioning|Each beacon has unique UUID + major/minor IDs printed on label and provisioned in admin dashboard|

### **FR-I.02 — Beacon Pairing Flow**

|**Field**|**Value**|
| :- | :- |
|Priority|Should|
|Description|Admin opens Settings → Beacons → "Add Beacon". App scans for nearby BLE devices, shows found beacons with signal strength. Admin selects device, names it (e.g., "Warehouse Floor 1"), assigns location (optional geofence coordinates for fallback), and confirms pairing.|
|Employee experience|Fully transparent. Employees don't see or manage beacons. Check-in logic is "GPS in-zone OR beacon-in-range" — either passes.|
|Acceptance criteria|Pairing completes in < 30s · Beacon health (battery level, last-seen time) visible in dashboard · Beacon can be reassigned or decommissioned|
|Related screens|Image 18 (Connect Beacon Device milestone)|

### **FR-I.03 — Beacon-Aware Check-in**

|**Field**|**Value**|
| :- | :- |
|Priority|Should|
|Description|When user taps Check-in, app concurrently checks (a) GPS location vs geofence AND (b) nearby BLE beacons. If EITHER passes, check-in proceeds. Beacon-only check-ins are tagged with beacon ID in audit log.|
|Privacy|Beacon UUIDs are not broadcast publicly (major/minor are company-specific). Employee phones scan beacons; beacons don't track phones.|
|Acceptance criteria|BLE scan completes in < 1.5s · Fallback to GPS if BLE permission denied · False positive rate (wrong beacon matched) < 0.1%|

### **FR-I.04 — Beacon Gamification Milestone**
Admin milestone "Connect Beacon Device" on Journey Map awards +100 pts. This nudges customers to adopt the hardware tier and strengthens the moat.


## **Module J — Compliance, Security & Admin Controls**
### **FR-J.01 — Role-Based Access Control**

|**Role**|**Permissions**|
| :- | :- |
|Admin (Owner)|Full access: company settings, billing, all employees, all reports, beacon management, role assignment, data export, delete operations|
|Manager|Team view, approvals, report viewing/export for own department, send invitations, manage leave|
|Employee|Personal dashboard, check-in/out, submit requests, view own history and points|
|Viewer (Read-only)|Dashboards and reports only — useful for Auditors, Finance, Compliance teams|

### **FR-J.02 — Data Residency & PDPL Compliance**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|All customer data stored in GCP me-central2 (Dammam) region. No cross-border replication. Personal data processing complies with KSA Personal Data Protection Law (PDPL).|
|Biometric data|NEVER leaves the device. Templates stored in OS secure enclave (iOS Secure Enclave, Android Strongbox).|
|Retention|Employee records retained for 2 years after leave date (KSA labor law requirement). Audit logs retained 5 years.|
|Right to deletion|Admin can fully delete an employee record via Employee Detail → Delete. Deletion is soft-delete for 30 days (grace for mistakes), then hard-deleted. Triggers anonymization in audit logs.|

### **FR-J.03 — Audit Log**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Immutable, append-only log of all security- and compliance-relevant events. Each event includes: timestamp (ISO 8601 UTC), actor (user ID), action, target, IP, device ID, geolocation (if relevant), and metadata.|
|Covered events|All check-ins/outs · Biometric enrollments/deletions · Role changes · Company code regeneration · GPS mismatch requests + decisions · Leave approvals/rejections · Data exports · Employee suspensions/deletions · Beacon pairing/unpairing · Settings changes|
|Access|Admin + Compliance Viewer only. Exportable as CSV for audits.|
|Acceptance criteria|Zero events lost (event bus with durable storage) · Sub-second query of last 30 days · Tamper-evident hash chain|

### **FR-J.04 — Bilingual Support (AR/EN)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|All user-facing UI and messaging available in Arabic (default for KSA) and English. Language auto-detected from OS settings on first launch; user can switch anytime in Profile. Full RTL layout for Arabic.|
|Content requirements|AR authored by Saudi native speaker. NOT machine-translated. Includes colloquial/dialectical tone where appropriate (e.g., friendly nudges), formal register for compliance screens and legal text.|
|Dates & numbers|Hijri calendar optionally available alongside Gregorian. Arabic-Indic numerals optional (default Western numerals even in AR UI for clarity).|
|Acceptance criteria|All strings externalized to i18n resource files · No hardcoded text anywhere · RTL/LTR layout mirrors correctly (including icons directionality where meaningful)|

### **FR-J.05 — Renewal Experience (M7 Milestone)**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Description|Final Journey Map milestone triggered at month 7. Framed as an achievement ("You've made it — your team has completed 7 months of verified attendance") not as a billing event. Shows team highlights, streaks sustained, badges earned, money saved (estimated payroll accuracy savings). Single primary CTA to renew with one tap.|
|Language|Never punitive. Never threatening. Treats renewal as a celebration.|

### **FR-J.06 — Reset Journey (Admin Only)**

|**Field**|**Value**|
| :- | :- |
|Priority|Could|
|Description|Admin diagnostic utility that resets the Journey Map progress back to step 1 (without erasing data). Useful for demos or for testing. Requires password + 2FA.|
|Related screens|Image 18 (small "Reset Journey" link visible)|


# **11. Non-Functional Requirements**
### **11.1 Performance**

|**Metric**|**Target**|
| :- | :- |
|App cold launch (4G, mid-range Android)|< 2.0 seconds|
|Biometric verification round-trip|< 2.0 seconds|
|GPS geofence check|< 1.5 seconds|
|Beacon scan + match|< 1.5 seconds|
|Landing page LCP (3G mobile)|< 2.5 seconds|
|Team dashboard render (100 employees)|< 0.5 seconds|
|Monthly attendance report export (50 employees, 30 days)|< 3 seconds|
|WebSocket message round-trip (live dashboard)|< 300 milliseconds|
|WhatsApp digest delivery (99th percentile)|< 60 seconds from scheduled time|
|Push notification delivery (95th percentile)|< 10 seconds|

### **11.2 Reliability & Availability**
- 99.9% monthly uptime SLA for customer-facing services
- 99.5% uptime for non-critical services (analytics, marketing automation)
- Zero-downtime deployments via blue-green strategy
- RTO (recovery time objective) ≤ 4 hours for critical incidents
- RPO (recovery point objective) ≤ 15 minutes
- Offline-first mobile for attendance (queued events up to 50 deep)

### **11.3 Security**
- TLS 1.3 for all data in transit
- AES-256 encryption at rest for all PII
- Biometric templates never transmitted — on-device only
- OWASP MASVS L2 compliance for mobile apps
- OWASP ASVS Level 2 compliance for backend
- Mandatory 2FA for Admin-role accounts
- 30-day rotating refresh tokens; 1-hour access tokens
- Penetration testing before each major release (quarterly cadence)
- SOC 2 Type II target within 12 months of production launch

### **11.4 Scalability**
- Multi-tenant architecture (tenant = company), row-level isolation with tenant\_id partition key
- Horizontal scaling of API layer (stateless, behind GCP load balancer)
- Phase 1 scale: 5,000 companies × 50 employees = 250,000 active users
- Phase 2 scale target: 50,000 companies × 100 employees = 5M active users
- Database partitioning by tenant for isolation and performance
- Auto-scaling based on active DAU and request-per-second thresholds

### **11.5 Usability & Accessibility**
- Zero training required for employees — activation without docs
- WCAG 2.1 AA color contrast compliance
- Minimum tap target 44×44 pt (iOS HIG) / 48×48 dp (Material)
- OS-level Reduce Motion setting honored — animations replaced by fades
- All empty states have a clear next-step CTA — no blank screens
- Screen reader labels for all interactive elements (VoiceOver + TalkBack)
- Dynamic type scaling supported on iOS; text resizing on Android

### **11.6 Localization**
- Full Arabic (RTL) and English (LTR) support
- Arabic authored by native Saudi speaker; reviewed by 2 additional natives pre-release
- Date/time: Hijri + Gregorian optional; Ramadan-aware shift adjustments (Phase 1.5)
- Currency: SAR only in Phase 1; multi-currency for GCC expansion Phase 2
- Right-to-left icon mirroring where directionality matters (e.g., chevrons, back arrows)

### **11.7 Maintainability & Observability**
- Structured logging (JSON) with trace IDs across all services
- Real-time error tracking via Sentry (mobile) + Datadog (backend)
- Product analytics via Mixpanel or Amplitude (funnel tracking, retention cohorts)
- Feature flags via LaunchDarkly or in-house system (percentage rollouts, kill switches)
- CI/CD: all PRs trigger lint + unit tests + integration tests; merges to main auto-deploy to staging
- Documented API via OpenAPI 3.0; versioned (/v1/, /v2/)


# **12. UX Principles & Design System**
### **12.1 Five Design Principles**
**1. Fast over fancy**

Every screen must load in under 500ms. If a visual flourish (animation, transition) adds latency perceptible to users, it gets cut. Exception: the two Aha Moments — these earn their latency.

**2. Celebrate, don't scold**

Positive reinforcement everywhere. Late arrival? "You made it — let's make tomorrow early." Streak broken? "New streak starts today — let's go." No red text unless it's a hard error.

**3. Arabic first, always**

Arabic is the default, not the afterthought. English mode is a first-class alternative, but never the primary design target. Every new screen is designed in AR RTL first, then mirrored to EN LTR.

**4. Progressive disclosure**

Show only what's needed now. Dashboard locked until first shift. Advanced settings hidden behind "Show more". Admins see admin UI; employees see employee UI; never mix.

**5. WhatsApp-first notifications**

For managers, WhatsApp is the dashboard. Every important event (digest, approval, alert) must work end-to-end over WhatsApp without requiring the user to open the app.

### **12.2 Design System Tokens**

|**Token**|**Value**|**Usage**|
| :- | :- | :- |
|Primary|#1E3A8A (deep blue)|Primary CTAs, headers, Authentica brand|
|Accent|#2563EB (blue)|Interactive elements, links|
|Teal / Cyan|#0EA5E9|Tertiary accents, data viz|
|Success|#16A34A (green)|Check-in CTA, shift active state, approvals|
|Warning|#D97706 (gold/amber)|Alerts, aha moments, early-checkout warning|
|Danger|#DC2626 (red)|Check-out CTA, rejection states|
|Neutral text|#0F172A|Body copy|
|Muted text|#64748B|Secondary, captions|
|Background|#F1F5F9 / #FFFFFF|App bg / card bg|

### **12.3 Typography**
- Arabic: IBM Plex Sans Arabic (primary), Tajawal (fallback)
- English: Inter (primary), SF Pro / Roboto (OS fallbacks)
- Base size: 16px / 22 DXA in docs. Line height 1.4 for AR, 1.5 for EN
- Font weights used: 400 regular, 500 medium, 700 bold. No italics in AR.

### **12.4 Motion & Micro-interactions**
- Standard transitions: 200ms ease-out
- Hero animations (check-in success, aha moments): 600ms spring
- Confetti: canvas-confetti library, limited to first check-in and aha moments
- Pulsing CTAs: used sparingly — only on the primary action on the current screen
- Journey Map transitions: Framer Motion, respect reduced-motion flag

### **12.5 Iconography**
- Lucide React (primary) for web and React Native
- Custom biometric icons (fingerprint, face, voice) — proprietary
- Emoji usage: constrained to celebrations and digests; never in form labels or compliance screens


# **13. Gamification Framework**
Gamification is the product's engagement spine — not a decorative layer. Every mechanic here is intentionally chosen to drive a specific behavior.

### **13.1 The Octalysis-inspired Drivers in WorkForce**

|**Driver**|**WorkForce Mechanic**|
| :- | :- |
|Epic Meaning & Calling|Journey Map framed as a personal arc. Renewal milestone treated as a chapter close.|
|Development & Accomplishment|Points, streaks, badge tiers, visible progress bars.|
|Empowerment & Feedback|Full Security Unlocked aha moment. Personalized daily reports with name.|
|Ownership & Possession|Balance Points — your wallet. Profile shows your badges, your stats.|
|Social Influence & Relatedness|Leaderboard · Team view · Shareable aha moments · Kudos (Phase 2)|
|Scarcity & Impatience|Weekly leaderboard reset. Limited-time streak challenges (Phase 2). Early adopter offer.|
|Unpredictability & Curiosity|Variable aha moment surprises. Hidden badges (Easter eggs) unlock unexpectedly.|
|Loss & Avoidance|Minimal — we deliberately under-index on loss mechanics to preserve dignity. Streaks can be saved once per month.|

### **13.2 Points Economy Details**

|**Event**|**Points (Balance)**|**Points (Total)**|**Cap**|
| :- | :- | :- | :- |
|Account Created|25|25|Once|
|Login via Authentica|25|25|Once|
|Fingerprint Registered|50|50|Once|
|Face Registered|50 (+5 smile bonus)|50 (+5)|Once|
|Voice Registered|50|50|Once|
|Full Security Unlocked (triple biometric)|30|30|Once (Aha)|
|First Check-in (ever)|100|100|Once (Aha)|
|On-time Check-in (daily)|10|10|1 per day|
|On-time Check-out (daily)|5|5|1 per day|
|Early Bird (15 min before shift)|5|5|1 per day|
|Streak day (consecutive)|5 × streak day|same|cap at +50/day|
|5-Day Streak milestone|150|150|Once|
|Team Player (10 shifts/month)|200|200|1 per month|
|Biometric Pro (2nd biometric)|75|75|Once|
|Points Master (2000 pts total)|300|300|Once|
|Referral — referee activates|50|50|per referee|
|Referee welcome bonus|25|25|Once per user|

### **13.3 Badge Tier Progression**

|**Tier**|**Total Points**|**Visual**|
| :- | :- | :- |
|Starter|0 – 499|Grey/neutral badge|
|Bronze|500 – 1,999|Bronze medallion|
|Silver|2,000 – 4,999|Silver medallion|
|Gold|5,000 – 9,999|Gold medallion|
|Platinum|10,000+|Platinum (iridescent) medallion|

### **13.4 Leaderboard Mechanics**
- **Individual view:** Points earned in the reset window (week/month/all-time). Shows top 3 on podium + ranked list.
- **Team view:** Average points per employee in a department. Normalized to prevent large departments from dominating.
- **Dignity rules:** Initials only on rows. No notifications on rank drops. No "last place" highlight.
- **Reset cadence:** Weekly on Monday 00:00; Monthly on 1st 00:00; All-time never resets.

### **13.5 Aha Moments — Design Rules**

|**Rule**|**Detail**|
| :- | :- |
|Full-screen|Aha moments always take the full screen — never inline.|
|Auto-dismiss|3-second countdown visible; user can tap to dismiss early.|
|Named celebration|Pre-label ("AHA MOMENT") signals the emotional significance.|
|Personalization|User's first name appears in copy.|
|Share button|Every aha moment ships with an OS share sheet (image + caption + referral link).|
|No ads|Aha moments never contain promotions, upsells, or unrelated content.|
|Frequency|No more than one aha moment per 24 hours to preserve specialness.|

### **13.6 Anti-Gaming Controls**
- Max 80 attendance-related points per day
- Repeated check-in/out within 30 min threshold does not earn points
- Referral fraud detection: same-device, IP clustering, referee inactivity within 7 days forfeits referrer points
- Manual admin override: admin can adjust points with full audit trail


# **14. AI & Intelligence Layer**
AI is not a feature bolt-on — it is woven through the product layer. Phase 1 ships 3 AI capabilities; Phase 2 expands significantly.

### **14.1 Phase 1 AI Capabilities**
**AI-1 Smart Digest Generation**

|**Field**|**Value**|
| :- | :- |
|Priority|Must|
|Purpose|Generates the WhatsApp daily/weekly digest copy with native Saudi-dialect Arabic tone — not just raw numbers.|
|Model|Fine-tuned Arabic LLM (Jais-30B or ALLaM-7B). Fallback: GPT-4 with Arabic prompts + style examples.|
|Example input|{attendance\_rate: 0.91, late\_count: 2, top\_streaker: 'Noura', streak: 5}|
|Example output (AR)|"صباحك ورد خالد ☀️ اليوم 91% حضروا في الوقت. نورة ما زالت محافظة على 5 أيام متتالية — شدّوا معها 🔥"|
|Guardrails|Never fabricate numbers · Never name specific late/absent employees negatively in the public digest · Always close with a positive note|

**AI-2 Voice-to-Action (Voice Commands)**

|**Field**|**Value**|
| :- | :- |
|Priority|Should (Phase 1.5 fast-follow)|
|Purpose|Admin can issue voice commands: "Approve Noura's leave", "Show me today's late arrivals", "Send a digest now"|
|Model|Whisper (speech-to-text, fine-tuned on Saudi dialect) + intent classifier + action executor|
|Acceptance|WER (word error rate) < 8% on Saudi dialect · Intent accuracy > 94% on top 20 commands|

**AI-3 Anomaly Detection**

|**Field**|**Value**|
| :- | :- |
|Priority|Should|
|Purpose|Detect unusual patterns: sudden absenteeism spike, cluster of GPS mismatches from one location (possible spoofing attempt), dropping streak rate across a department.|
|Signals surfaced to admin|"3 employees from the Sales team haven't checked in for 2 days — check in with them?" · "GPS mismatch rate on the Jeddah branch is 5× normal — verify device compromise?"|
|Model|Lightweight statistical models (z-score, rolling-window percentile) in Phase 1; ML forecast models Phase 2.|

### **14.2 Phase 2 AI Expansion**
- **Conversational HR Agent —** WhatsApp-native chatbot that handles leave requests, shift swaps, policy questions in Arabic/English.
- **Performance Insights —** Predictive attrition scoring, engagement risk alerts, recommended interventions.
- **Auto-scheduling —** AI proposes shift schedules optimizing for coverage, fairness, and employee preferences.
- **Natural-Language Report Builder —** "Show me all late arrivals in Jeddah last month grouped by department" → generates the report live.
- **AI Policy Engine —** Automatically approves routine leave requests based on company policy; escalates exceptions.

### **14.3 Responsible AI Principles**
- Explainability: every AI-driven decision surfaces a plain-language rationale
- Human-in-the-loop: critical decisions (firing, performance reviews) are never fully automated
- Bias testing: quarterly audit of AI outputs for demographic fairness
- Data privacy: no customer data used to train shared models without explicit opt-in
- Transparency: users see an "AI-generated" badge on any AI-authored content





**PART IV**

**Technical Architecture**

Sections 15 – 19

*System design · Stack · Data model · Integrations · Security & compliance*


# **15. System Architecture**
avaiLo WorkForce is built as a mobile-first, cloud-native system optimised for Saudi Arabia residency, bilingual AR/EN experience, and high availability during business hours (07:00–19:00 AST). The architecture is intentionally modular so that Phase 2 products (Task Management, Performance, Payroll) can plug into the same core services.
## **15.1 Architecture Overview**
**The system is organised in five logical layers:**

1. Client Layer — React Native mobile apps (iOS + Android), responsive web admin console, WhatsApp bot channel, and embedded Telegram bot for notifications.
1. Edge & API Layer — GCP Cloud Load Balancer, Cloud Armor (WAF), and an API Gateway (Apigee) that terminates TLS, enforces rate limits, and routes to backend services.
1. Service Layer — Python FastAPI microservices organised by bounded context: Identity, Attendance, Biometric, Gamification, Notifications, Reporting, Beacon, AI-Insights.
1. Data Layer — PostgreSQL (primary OLTP, Cloud SQL me-central2), Cloud Storage (media + audit logs), Redis (session cache + leaderboard sorted sets), BigQuery (analytics + reporting OLAP).
1. Integration Layer — Authentica SSO, WhatsApp Business API (via BSP), Beacon SDK, FCM/APNs, Google Maps, and Phase-2 connectors for Mudad / GOSI / WPS.

## **15.2 Service Decomposition**
Each service is independently deployable, owns its data, and communicates asynchronously via Pub/Sub for non-blocking operations (notifications, digest generation, analytics events):

|**Service**|**Responsibility**|**Primary Store**|**Sync / Async**|
| :- | :- | :- | :- |
|identity-svc|Auth via Authentica, RBAC, session, user profile, biometric templates (encrypted)|PostgreSQL + KMS|Sync|
|attendance-svc|Check-in / check-out, shift lifecycle, geo-fence validation, offline queue reconciliation|PostgreSQL|Sync + Async|
|biometric-svc|Fingerprint / face / voice matching, anti-spoofing, liveness, template vault|PostgreSQL + Cloud Storage|Sync|
|gamification-svc|Points ledger, badges, streaks, journey state, leaderboards|PostgreSQL + Redis|Sync + Async|
|notification-svc|Push (FCM/APNs), WhatsApp digest, in-app inbox, email|PostgreSQL + Pub/Sub|Async|
|reporting-svc|Dashboards, custom reports, exports (PDF/Excel)|BigQuery + PostgreSQL|Sync|
|beacon-svc|Beacon registration, pairing, presence validation|PostgreSQL|Sync|
|ai-insights-svc|Digest generation, anomaly detection, voice-to-action, Arabic NLU|Vertex AI + Pub/Sub|Async|
|audit-svc|Append-only event log for PDPL, tamper-evident storage|Cloud Storage (WORM)|Async|

## **15.3 Key Architectural Principles**
- **Mobile-first, offline-first.** Check-ins must succeed even on flaky 3G — all writes are locally queued, synced on reconnect, and server-reconciled using idempotency keys.
- **Regional isolation.** All customer data (PII, biometric templates, attendance records) is stored and processed exclusively in GCP me-central2 (Dammam) per KSA PDPL data-residency requirements.
- **Zero-trust inter-service.** Service-to-service calls are mutually authenticated via workload identity + mTLS; no implicit network trust.
- **Event-driven notifications.** Attendance events fan out via Pub/Sub topics so downstream consumers (notifications, gamification, analytics) scale independently.
- **Biometric data never leaves KSA.** Templates are encrypted at rest with Cloud KMS customer-managed keys; matching happens in-region; raw samples are discarded after enrolment.
- **Graceful degradation.** If Authentica is unavailable, users who checked in within the last 8 hours retain a signed offline session token so shifts are not disrupted.

|<p>**Deployment Topology**</p><p>Region: GCP me-central2 (Dammam) — primary, me-central1 (Doha) — DR warm standby.</p><p>Compute: Cloud Run (stateless services) + GKE (stateful workloads: matching, queue consumers).</p><p>Zones: Multi-zone across 3 AZs for 99.9% uptime SLA.</p><p>Environments: dev → staging → production with identical IaC (Terraform) definitions.</p>|
| :- |

## **15.4 Request Flow: Employee Check-In**
The canonical hot path that defines the user experience:

1. Employee opens app → local session validated (identity-svc cached JWT, <100 ms).
1. Tap 'Check In' → device captures GPS + timestamp + selected biometric method.
1. Biometric scan executed on-device first pass; template hash sent to biometric-svc for second-factor match (target p95 <800 ms).
1. Attendance-svc validates geo-fence against company policy, creates CheckIn record with idempotency key.
1. Success event published to Pub/Sub → gamification-svc awards points, notification-svc queues manager digest, ai-insights-svc streams event to BigQuery.
1. Client receives 200 OK with points delta + animation payload → shows confetti + updated Journey Map.
1. End-to-end target: p95 <1.5 s on 4G, p99 <3.0 s on 3G. Offline path: check-in written to local queue, shown as 'pending sync'.


# **16. Technology Stack**
Stack choices prioritise (a) Arabic/RTL language maturity, (b) mobile performance on mid-range Android devices common in KSA, (c) hiring availability in the region, and (d) GCP me-central2 native support.
## **16.1 Frontend**

|**Layer**|**Technology**|**Rationale**|
| :- | :- | :- |
|Mobile apps (iOS + Android)|React Native 0.74 + TypeScript|Single codebase, excellent Arabic/RTL support, mature biometric & BLE libraries, OTA updates via CodePush.|
|Web admin console|React 18 + Vite + TypeScript|Fast HMR, modern build pipeline, tree-shaken bundles for Saudi 4G.|
|UI component library|Tamagui + custom design system|Cross-platform (RN + web), theme-aware, optimised for 60 fps on mid-range devices.|
|Motion & animation|Framer Motion (web) + Reanimated 3 (mobile)|Drives gamification micro-interactions (points fly-up, streak flame, confetti).|
|Charting|Recharts + Victory Native|Dashboard visualisations; supports RTL axis ordering.|
|i18n|i18next + react-i18next|AR/EN runtime switching, interpolation, locale-aware date/number formatting.|
|Maps|Google Maps SDK for RN|Geofence visualisation, office location confirmation, mandated KSA data flow.|
|BLE|react-native-ble-plx|Beacon pairing and presence validation on iOS + Android.|

## **16.2 Backend**

|**Layer**|**Technology**|**Rationale**|
| :- | :- | :- |
|API services|Python 3.12 + FastAPI + Pydantic v2|Async I/O, excellent OpenAPI generation, strong typing, ML-adjacent libraries.|
|Authentication|Authentica Enterprise SSO + JWT (RS256)|Mandatory KSA enterprise SSO; short-lived tokens + refresh rotation.|
|Biometric matching|NIST-grade SDK (Innovatrics or Neurotec) + ONNX Runtime|On-device first pass, server-side verification; liveness + anti-spoofing certified.|
|Background jobs|Celery + Redis broker|Digest generation, scheduled invitations, renewal reminders, report exports.|
|Event bus|GCP Pub/Sub|At-least-once delivery, dead-letter queues, integrates natively with BigQuery streaming.|
|API gateway|Apigee X|Rate limiting, API keys for Phase-2 partner access, analytics.|
|Runtime|Cloud Run (stateless) + GKE Autopilot (stateful)|Scale-to-zero for dev; elastic scaling during 07:00–09:00 check-in peaks.|

## **16.3 Data & Storage**

|**Store**|**Technology**|**Use**|
| :- | :- | :- |
|Primary OLTP|PostgreSQL 16 (Cloud SQL)|Users, companies, shifts, check-ins, leave requests, points ledger.|
|Cache & leaderboards|Redis 7 (Memorystore)|Session cache, rate-limit counters, leaderboard sorted sets, feature flags.|
|Object storage|GCP Cloud Storage|Biometric templates (encrypted), profile photos, report exports, audit logs.|
|Analytics warehouse|BigQuery (me-central2)|OLAP for dashboards, retention analytics, anomaly detection training.|
|Secrets|Secret Manager + Cloud KMS|API keys, biometric encryption keys (customer-managed CMEK).|
|Audit log|Cloud Storage with Object Versioning + Bucket Lock (WORM)|Tamper-evident, 7-year retention per KSA labour law.|

## **16.4 Observability & DevEx**

|**Capability**|**Tooling**|
| :- | :- |
|Error tracking|Sentry (mobile + backend)|
|APM & tracing|Datadog (distributed traces, custom RUM for mobile)|
|Product analytics|Mixpanel (funnel, retention, aha-moment tracking)|
|Logs|Cloud Logging → BigQuery sink|
|Uptime & SLOs|Datadog Synthetics + Google Cloud Monitoring|
|CI/CD|GitHub Actions → Cloud Build → Cloud Deploy (blue/green)|
|IaC|Terraform + Terragrunt (env-isolated state)|
|Feature flags|LaunchDarkly (kill switches + gradual rollouts)|
|Testing|Pytest + Playwright (web) + Detox (mobile E2E)|


# **17. Data Model Overview**
The following domain model captures the core entities and their key relationships. Full ERD, field-level definitions, indexes, and migration plan will be maintained in the engineering spec repository; this section provides the business-facing view.
## **17.1 Core Entities**

|**Entity**|**Purpose**|**Key Fields**|
| :- | :- | :- |
|Company|Tenant root; one per SME customer|id, legal\_name, cr\_number, office\_location (PostGIS point), checkin\_radius\_m, timezone, plan\_tier, renewal\_date, status|
|Employee|User within a company|id, company\_id, employee\_code, full\_name\_ar, full\_name\_en, phone, email, role, department, shift\_type\_id, status, hire\_date|
|Role|RBAC role assignment|id, employee\_id, role\_type (admin / manager / employee / viewer), scope, granted\_by, granted\_at|
|ShiftType|Schedule template|id, company\_id, name (e.g. Morning/Night), start\_time, end\_time, grace\_period\_min, work\_days\_mask|
|CheckIn|Single check-in / check-out event|id, employee\_id, type (in/out), timestamp, location, verification\_method, verification\_score, beacon\_id, is\_offline\_sync, idempotency\_key|
|BiometricTemplate|Encrypted enrolment template|id, employee\_id, modality (fp/face/voice), encrypted\_payload, kms\_key\_id, quality\_score, enrolled\_at, revoked\_at|
|LeaveRequest|Leave / excuse workflow|id, employee\_id, type (annual/sick/emergency/excuse), start\_date, end\_date, reason, status, approver\_id, decision\_at|
|Beacon|Paired BLE device|id, company\_id, mac\_address, device\_label, office\_location\_id, battery\_level, last\_seen\_at, status|
|PointsLedger|Append-only points transactions|id, employee\_id, event\_type, points\_delta, balance\_after, total\_after, related\_entity\_id, timestamp|
|Badge|Earned achievement|id, employee\_id, badge\_code, tier, earned\_at, points\_awarded|
|JourneyState|Per-user milestone tracker|id, employee\_id, track (admin/employee), milestones\_completed[], current\_streak, last\_activity\_at|
|NotificationPreference|Channel & schedule prefs|id, employee\_id, channel (push/whatsapp/email), digest\_frequency, send\_time, enabled|
|AuditEvent|Tamper-evident compliance log|id, company\_id, actor\_id, action, target\_entity, before\_state, after\_state, timestamp, hash\_chain|

## **17.2 Key Relationships**
- Company 1—N Employee (tenant isolation enforced at every query via row-level security).
- Employee 1—N CheckIn (immutable event stream; check-in and check-out are separate rows linked by shift\_id).
- Employee 1—N BiometricTemplate (up to 3 active modalities: fingerprint, face, voice).
- Employee 1—N PointsLedger (append-only; balance and lifetime total are materialised columns updated atomically).
- Company 1—N Beacon (Business and Enterprise tiers; optional, non-blocking to check-in flow).
- Employee 1—1 JourneyState (single live state row; milestone history captured via PointsLedger).

## **17.3 Data Retention & Lifecycle**

|**Data Class**|**Retention**|**Justification**|
| :- | :- | :- |
|Attendance records|7 years|KSA labour law record-keeping requirement.|
|Biometric templates|Until employee termination + 90 days|Operational need; destroyed on offboarding per PDPL.|
|Raw biometric samples|Discarded immediately after enrolment|Minimisation principle; only derived templates stored.|
|Audit events|7 years (WORM)|Compliance + incident investigation.|
|Backups|35-day point-in-time recovery|Operational resilience, quarterly full snapshots.|
|Product analytics (PII-scrubbed)|24 months rolling|Retention and engagement analysis.|
|Session tokens|8 hours (access) / 30 days (refresh)|Security-usability balance.|


# **18. Integrations**
Integration strategy is phased. Phase 1 (MVP) includes only what is essential for check-in, notification, and identity. Phase 2 expands into payroll, compliance reporting, and government-mandated systems.
## **18.1 Phase 1 Integrations (Mandatory for MVP)**

|**Integration**|**Purpose**|**Protocol / SDK**|**Criticality**|
| :- | :- | :- | :- |
|Authentica SSO|Enterprise authentication|OAuth 2.0 / OIDC + SDK|Critical|
|WhatsApp Business API|Digest + approval notifications|via BSP (Unifonic or Infobip) REST API|High|
|Firebase Cloud Messaging (FCM)|Android push notifications|FCM HTTP v1|High|
|Apple Push Notification service (APNs)|iOS push notifications|APNs HTTP/2|High|
|Google Maps SDK|Office location, geofence UI|Maps SDK for iOS/Android + Web JS API|High|
|Beacon SDK|BLE pairing + presence detection|react-native-ble-plx + vendor SDK|Medium|
|Vertex AI|Arabic digest generation, NLU|REST API (Gemini / ALLaM fine-tune)|Medium|

## **18.2 Phase 2 Integrations (Post-MVP)**

|**Integration**|**Purpose**|**Timeline**|
| :- | :- | :- |
|Mudad (Ministry of HR)|Labour contract registration & compliance|Quarter 3 post-launch|
|GOSI (General Organisation for Social Insurance)|Employee registration + wage protection reporting|Quarter 3 post-launch|
|WPS (Wage Protection System)|Salary disbursement compliance|Quarter 4 post-launch|
|Nitaqat (Saudization tracking)|Nationality-based workforce reporting|Quarter 4 post-launch|
|Absher / Nafath|National ID verification for employees|Under evaluation|
|Accounting connectors|Xero / Zoho Books / QuickBooks MENA|Based on customer demand signal|
|HRIS connectors|Zoho People, BambooHR, SAP SuccessFactors|Enterprise tier only|

## **18.3 Integration Design Principles**
- All third-party calls are wrapped in resilient client libraries with retries, exponential backoff, and circuit breakers.
- No third-party integration is on the critical path of check-in except Authentica (cached JWT mitigates short outages).
- WhatsApp BSP choice is abstracted behind an internal messaging port — the business can switch BSPs without product changes.
- All integration credentials are stored in Secret Manager; no secrets in source code or environment files.
- Integration SLAs, rate limits, and fallback strategies are documented per integration in a runbook.

|<p>**Strategic Note: WhatsApp BSP Selection**</p><p>Unifonic is KSA-headquartered, Arabic-native support, and has pre-approved templates for HR use cases — recommended primary.</p><p>Infobip offered as failover given its global scale and regional DC.</p><p>The cost model (~USD 0.04 per business-initiated conversation) fits within our unit economics at all tiers; see Section 20 for pricing impact.</p>|
| :- |


# **19. Security, Privacy & KSA Compliance**
Security and compliance are foundational, not add-ons. Because WorkForce handles biometric data (a special category under PDPL) and supports employee-employer relationships governed by Saudi Labour Law, every design decision is evaluated against PDPL, SAMA guidance where applicable, and OWASP MASVS L2.
## **19.1 KSA Regulatory Scope**

|**Regulation / Standard**|**Relevance**|**Our Posture**|
| :- | :- | :- |
|PDPL (Personal Data Protection Law, KSA 2023)|Governs collection, storage, transfer, and rights over personal data including biometrics.|Full compliance; appointed DPO; data residency in KSA; explicit consent flows for biometric enrolment.|
|Saudi Labour Law (Royal Decree M/51)|Defines employer record-keeping, leave entitlements, working hours.|Attendance records retained 7 years; leave types and accrual aligned to statutory minima (21 annual, 30 sick).|
|Nitaqat (Saudization)|Tracks Saudi vs non-Saudi workforce ratios.|Nationality field captured (optional, consent-based) with Phase-2 integration to official Nitaqat reporting.|
|GOSI / WPS|Social insurance and wage protection.|Phase-2 integration; MVP exports data in Mudad-compatible format.|
|CST Cloud Computing Regulatory Framework|Classifies cloud services and data handling.|Deployed on GCP me-central2 which holds CSP Tier-C accreditation for government data.|

## **19.2 Security Controls**
### **Authentication & Access**
- Authentica SSO enforced at first login; MFA recommended for Admin role.
- JWT access tokens (RS256, 8-hour TTL) + refresh tokens (30-day rotation with reuse detection).
- Biometric unlock required for sensitive actions (payroll export, employee termination, beacon reset).
- Role-Based Access Control: Admin / Manager / Employee / Viewer (Section 10 Module J).
- Automatic session termination on role change or password reset.
### **Data Protection**
- TLS 1.3 for all client-server and service-service traffic; mTLS between microservices.
- At-rest encryption with Cloud KMS customer-managed keys (CMEK).
- Biometric templates: encrypted per-employee with unique DEKs, wrapped by company-level KEKs.
- Field-level encryption for national IDs, phone numbers, and salary fields.
- Database row-level security ensures tenant isolation cannot be bypassed by application bugs.
### **Application Security**
- OWASP MASVS L2 compliance for mobile apps (verified via annual third-party audit).
- Dependency scanning (Dependabot + Snyk) on every PR; critical CVEs block deployment.
- Static analysis (SonarCloud) + dynamic scanning (OWASP ZAP) in CI.
- API rate limiting per user + per IP to mitigate credential stuffing.
- Input validation via Pydantic schemas; prepared statements everywhere — zero raw SQL.
### **Operational Security**
- Zero-standing-access: production access via just-in-time elevation with approval + audit.
- All admin actions logged to the append-only audit store with cryptographic hash chaining.
- Quarterly penetration tests by an accredited Saudi cybersecurity firm.
- Annual SOC 2 Type II audit (Year 2 target).
- Incident response plan with 72-hour PDPL breach notification procedure.

## **19.3 Privacy by Design**
- Biometric enrolment is opt-in; employees can always use a fallback PIN (admin-configurable).
- Data minimisation: we collect only what is operationally necessary; salary is not required for MVP.
- Purpose limitation: biometric templates are used only for attendance verification — never shared, sold, or used for training models.
- Data subject rights (access, rectification, deletion) supported via in-app self-service and DPO email.
- Right to be forgotten: full anonymisation pipeline; audit records retain ID hashes only.
- Consent management: granular consents (biometric, location, WhatsApp) are individually revocable.
- Processor agreements in place with all sub-processors (GCP, Unifonic, Authentica, Vertex AI).

|<p>**Biometric Data — Red Lines**</p><p>We will never sell, share, or rent biometric data.</p><p>Biometric templates never leave KSA borders.</p><p>Raw biometric samples (image, audio) are destroyed within 60 seconds of template creation.</p><p>No biometric data is used to train general-purpose AI models.</p><p>Employees can delete their biometric templates at any time; fallback authentication is always available.</p>|
| :- |

## **19.4 Audit & Accountability**
Every mutation in the system produces an AuditEvent row. Audit events are hash-chained: each event contains a cryptographic hash of the previous event's payload. Admins can export the audit log at any time; investigators can verify chain integrity to detect tampering. Retention is 7 years in WORM storage.

## **19.5 Compliance Roadmap**

|**Certification / Audit**|**Target Timeline**|**Priority**|
| :- | :- | :- |
|PDPL self-attestation + DPO appointment|Launch (M0)|Must|
|MASVS L2 third-party assessment|M6 post-launch|Must|
|CITC CSP compliance sign-off (via GCP)|M0 (inherited)|Must|
|SOC 2 Type I|M12 post-launch|Should|
|SOC 2 Type II|M24 post-launch|Should|
|ISO 27001|M24–30 post-launch|Could|





**PART V**

**Business & Execution**

Sections 20 – 23

*Pricing · Go-to-Market · Roadmap · Risks & Mitigations*


# **20. Business Model & Pricing**
avaiLo WorkForce monetises via a four-tier subscription model with per-employee pricing on paid tiers. Hardware (Beacon) is offered bundled on higher tiers and as an add-on elsewhere. The pricing ladder is designed for a self-serve bottom and a sales-assisted top.
## **20.1 Pricing Tiers**

|**Tier**|**Target**|**Price (SAR / employee / month)**|**Included Headcount**|**Key Features**|
| :- | :- | :- | :- | :- |
|Free|Micro SMEs & trials|0|Up to 5 employees|Biometric check-in, basic dashboard, journey map, in-app notifications, AR/EN.|
|Growth|Small SMEs (10–25)|15|Unlimited|Everything in Free + WhatsApp digest, scheduled invitations, leave workflow, custom reports, 1 admin + 2 managers.|
|Business|Mid-SMEs (25–50)|12|Unlimited + 5 Beacons included|Everything in Growth + Beacon device, voice + face biometric, team leaderboards, API access, web admin console.|
|Enterprise|SMEs 50+ or multi-branch|Custom|Unlimited|Everything in Business + multi-branch, SSO with corporate IdP, custom integrations, dedicated CSM, SLA.|

## **20.2 Hardware & Add-Ons**

|**Item**|**Price (SAR)**|**Notes**|
| :- | :- | :- |
|Beacon Device (unit)|120 (one-time)|Bundled: 5 included in Business tier; additional units at 120 SAR each.|
|Beacon installation (optional on-site)|200 per office|Enterprise tier only; covers mounting + network tuning.|
|Additional WhatsApp business conversations|0\.15 per conversation beyond tier quota|Tiers include 500 (Growth), 2,000 (Business), unlimited (Enterprise) outbound digests per month.|
|Custom Arabic voice phrase pack|Included|No extra cost — part of brand differentiation.|
|Premium support (SLA)|Included in Enterprise; +500 SAR/mo on Business|1-hour response, 4-hour resolution for P1 incidents.|

## **20.3 Early Adopter Offer**

|<p>**First 10 Customers — Launch Promotion**</p><p>1 month free on any paid tier (Growth or Business).</p><p>5 Beacon devices included at no charge for Business-tier adopters.</p><p>Founder-led onboarding session (2 hours, Arabic).</p><p>Direct WhatsApp line to product team for 90 days.</p><p>Lifetime 20% discount on Beacon unit price.</p><p>Named in launch case-study (opt-in, with discount extension).</p>|
| :- |

## **20.4 Pricing Rationale**
- **Growth > Business per-seat pricing.** Business is cheaper per seat than Growth because customer value (Beacon, voice, leaderboards) is unlocked by scale — we want mid-SMEs to upgrade, not penalise them.
- **Free tier capped at 5 employees.** Enough to let a small business fully use the product and feel the Aha Moments; beyond 5, the value of admin tools and digests forces an upgrade conversation.
- **Hardware as upsell, not entry cost.** A free Beacon bundle in Business tier removes a purchase objection and deepens the moat — once the device is installed, switching costs rise.
- **Local currency, local billing.** SAR pricing, VAT-inclusive invoicing, Mada card acceptance, and STC Pay / Apple Pay are all launch-day requirements.

## **20.5 Unit Economics (Target at Scale)**

|**Metric**|**Year 1 Target**|**Year 3 Target**|**Notes**|
| :- | :- | :- | :- |
|Customers (paid)|120|1,200|SME TAM ~300k businesses in KSA; Saudization-driven HR-tech tailwind.|
|Average seats per customer|22|28|Product-led upsell as teams grow.|
|Blended ARPU (SAR/mo/customer)|290|360|Mix of Growth + Business + a few Enterprise.|
|Gross margin|72%|82%|Infra + WhatsApp + Beacon COGS; improves with scale.|
|CAC payback (months)|9|5|WhatsApp-led acquisition + referral flywheel drop CAC over time.|
|Net revenue retention|105%|115%|Expansion via seats + tier upgrades + Phase-2 add-ons.|
|Monthly logo churn|3\.5%|1\.8%|Stickiness from biometric + Beacon + habit.|


# **21. Go-to-Market Strategy**
Our GTM is designed around the behavioural reality of Saudi SME owners: they discover software via WhatsApp forwards and trust referrals from peers more than ads. Our acquisition engine is built to feed that pattern, not fight it.
## **21.1 Positioning Statement**

|<p>**Positioning**</p><p>For Saudi SME owners (10–50 employees) who are tired of buddy punching, paper registers, and spreadsheet chaos,</p><p>avaiLo WorkForce is the only smart attendance app that combines fingerprint-grade identity, daily WhatsApp summaries, and a game your team actually enjoys,</p><p>because it was built in Riyadh, speaks your dialect, and respects Saudi labour law — not adapted from a foreign product that doesn't.</p>|
| :- |

## **21.2 Channel Strategy**

|**Channel**|**Audience Stage**|**Mechanic**|**Priority**|
| :- | :- | :- | :- |
|WhatsApp direct outreach|Top of funnel|Targeted outreach via HR/owner communities; click-to-WhatsApp ad on Meta.|P0|
|Founder-led LinkedIn content (Arabic)|Top of funnel|3 posts/week: Saudi SME stories, product behind-the-scenes, labour-law explainers.|P0|
|Referral programme|Expansion|1 month free for referrer + referee; leaderboard of top referrers.|P0|
|Local business community events|Top + mid funnel|Chambers of Commerce, Monsha'at events, Saudi Business Fast Growth 100.|P1|
|Accountant / PRO partnerships|Mid funnel|Revenue share with accounting offices that resell to SME clients.|P1|
|Product Hunt MENA / Arabic tech press|Top of funnel|Launch week coverage in Saudi business media.|P2|
|SEO (Arabic keywords)|Top of funnel|'نظام حضور وانصراف', 'برنامج بصمة للموظفين', 'حضور وانصراف سعودي'.|P2|
|Paid search (Google Ads AR)|Top of funnel|After SEO baseline is established; bid on commercial-intent terms.|P3|

## **21.3 Acquisition Funnel**

|**Stage**|**Primary Asset**|**Target Conversion**|
| :- | :- | :- |
|Awareness|WhatsApp CTA, Arabic LinkedIn posts, referral forwards|n/a|
|Interest|Landing page (performai.adeed.sa) — Arabic-first, under-1-minute value clarity|8% → sign up|
|Trial|Free tier or '1 month free' promo — Admin onboarding in <10 minutes|55% → active|
|Activation (Aha Moment)|First team check-in within 3 days = habit formed|70% → W1 retention|
|Monetisation|Upgrade prompt at 5-employee ceiling or digest demand|28% → paid|
|Expansion|Team grows, additional managers, Beacon trial, Phase-2 modules|115% NRR target|

## **21.4 Sales Motion**
- **Free & Growth tiers:** Fully self-serve. Sign-up → onboarding → first-shift Aha Moment with zero human intervention.
- **Business tier:** Light-touch sales: 30-minute Arabic demo over WhatsApp video, Beacon provisioning concierge.
- **Enterprise tier:** Full sales cycle: discovery → scoping → security review → pilot → rollout. Dedicated CSM post-sale.
- **Referral concierge:** Named founder-level contact for any customer who brings 3+ paying referrals.

## **21.5 Launch Plan — First 90 Days**

|**Phase**|**Focus**|**KPI**|
| :- | :- | :- |
|Week 1-2: Soft launch|10 hand-picked early adopters; founder-led onboarding; rapid feedback loop.|10 customers activated, NPS >40|
|Week 3-6: Arabic content push|3 LinkedIn posts/week; 2 customer mini-case studies; launch Arabic FAQ hub.|1,000 signups, 50 paid|
|Week 7-10: Paid WhatsApp campaign|Click-to-WhatsApp on Meta; community sponsorships; referral program goes live.|3,000 signups, 150 paid|
|Week 11-13: Business tier spotlight|Beacon-centric demo content; partner launch with 2 accounting offices.|200 paid, 15% on Business tier|


# **22. Phase 2 Roadmap & Product Vision**
WorkForce is the wedge, not the whole product. Attendance is where Saudi SMEs feel the most acute daily pain, and where identity + habit + gamification create the stickiest hook. Once WorkForce is embedded, the platform expands outward across the employee-lifecycle.
## **22.1 The Platform Vision**
avaiLo T2 is positioned to become the operating system for SME workforce management in KSA — starting with attendance and extending into task management, performance, learning, engagement, and payroll compliance. Every module reuses the same identity, gamification, and notification layers built for WorkForce.

## **22.2 Phase 2 Module Candidates**

|**Module**|**Problem Solved**|**Tentative Timeline**|**Strategic Fit**|
| :- | :- | :- | :- |
|Task Management|No structured way for Saudi SMEs to assign and track daily tasks. Voice-first Arabic task creation as a killer feature.|M6 – M9 post-launch|High — same users, same identity, obvious cross-sell.|
|Performance & OKRs|Subjective, once-a-year performance reviews. Replace with continuous, data-driven, AI-assisted check-ins.|M9 – M12|High — monetisation lever and data moat.|
|Learning & Development|SMEs underinvest in L&D. Micro-learning tied to performance goals, AI-curated Arabic content.|M12 – M15|Medium — depends on content partnerships.|
|Payroll & WPS Compliance|Integration with WPS and GOSI for wage protection. Bridges attendance → payroll seamlessly.|M12 – M18|Very high — completes the HR suite; significant ARPU lift.|
|Engagement & Recognition|Peer recognition, pulse surveys, sentiment tracking — all in Arabic dialect.|M15 – M18|Medium — defensive moat against Zoho et al.|
|Conversational HR Agent|Always-on Arabic AI agent for policy questions, leave balance, shift queries via WhatsApp or in-app.|M12 – M15|Very high — category-defining differentiator.|
|Rewards Marketplace|Convert earned points to real rewards (gift cards, experiences).|M18+|Medium — partnership-dependent.|
|Multi-branch & Franchise|Group-level dashboards, cross-location leaderboards.|M9 – M12|High — moves us upmarket.|

## **22.3 Platform Flywheels**
- **Identity flywheel.** Once biometric enrolment is done, every new module benefits — no re-onboarding friction for Task, Performance, or Payroll.
- **Data flywheel.** Attendance data feeds performance insights; performance data powers retention analytics; retention analytics drives L&D recommendations.
- **Gamification flywheel.** Points earned in Attendance transfer to a shared Balance that can be spent in Rewards Marketplace — giving every module compounded engagement.
- **Arabic AI flywheel.** Every module contributes to a proprietary Arabic workplace corpus; the more modules live, the better the conversational agent becomes.


# **23. Risks & Mitigations**
The top execution risks to MVP launch and first-year growth, ranked by the product of likelihood × impact. Each risk has a named owner and a pre-agreed mitigation.
## **23.1 Top 10 Risks**

|**#**|**Risk**|**Likelihood**|**Impact**|**Mitigation**|**Owner**|
| :- | :- | :- | :- | :- | :- |
|R1|WhatsApp Business API policy or pricing change disrupts the digest feature.|Medium|High|Dual-BSP architecture (Unifonic + Infobip); email + push fallback; 3-month runway of pre-approved templates.|CTO|
|R2|Authentica SSO outage blocks all check-ins.|Low|High|Signed offline session tokens valid 8 hours; local fallback PIN for Admins; SLA-backed vendor contract.|CTO|
|R3|Beacon hardware supply-chain delay or vendor lock-in.|Medium|Medium|Qualify two Beacon SKUs (different vendors); stock 90-day inventory; software works without Beacon (geofence fallback).|COO|
|R4|PDPL enforcement changes biometric storage requirements mid-launch.|Low|High|DPO engaged monthly with regulator updates; biometric module is modular and re-certifiable without reshipping app.|Legal / DPO|
|R5|Jisr or Mudad launches a direct competitive feature at a dumping price.|Medium|Medium|Deepen moat: Beacon + voice + Arabic AI experience > feature parity; lock-in via habit and gamification.|CEO|
|R6|Biometric false rejection rate frustrates users and drives churn.|Medium|High|Multi-modal fallback (any of 3 biometrics); human override via manager approval; publish per-tenant accuracy dashboards.|CPO|
|R7|Arabic dialect coverage in AI digest is too uneven (Saudi vs Egyptian vs Levantine).|Medium|Medium|Ship with Saudi dialect as default; fallback to MSA; fine-tune on real customer data post-launch.|CPO|
|R8|Low WhatsApp opt-in rate limits digest adoption and defensibility.|Medium|Medium|Frame opt-in as a hero feature during onboarding; show preview of digest before asking; offer delayed prompt.|CPO|
|R9|Hiring Arabic-native mobile and Python engineers in Riyadh takes longer than planned.|High|Medium|Hybrid remote model with GCC-wide talent; partner with bootcamps; founder-led recruiting for first 10 hires.|CEO|
|R10|Payment failures (Mada / STC Pay) cause involuntary churn.|Medium|Medium|Dunning flows with Arabic WhatsApp reminders; multiple payment methods; grace period + manual intervention.|COO|

## **23.2 Launch Go / No-Go Criteria**
Before public launch, the following criteria must be met. Missing any one triggers a 2-week delay minimum:

1. Check-in success rate ≥ 98% across 50 pilot users over 14 days.
1. Biometric false-rejection rate ≤ 3% at p95.
1. WhatsApp digest delivery rate ≥ 95% at scheduled send times.
1. PDPL DPO sign-off on biometric consent flow and data lifecycle.
1. Authentica production integration load-tested to 10x expected peak.
1. No P0 / P1 bugs open for more than 72 hours in the final 2 weeks.
1. Incident response runbook tested via tabletop exercise.
1. Data residency audit (all tenant data confirmed in me-central2) passed.

## **23.3 Operating Principles Under Uncertainty**
- **Small, reversible bets.** Every pricing, feature, or copy decision is shipped behind a feature flag and measured before being made default.
- **Customer advisory board.** 10 founding customers get quarterly voice-time with the founder in exchange for data and candor.
- **Weekly release cadence.** Every Tuesday release; hotfix path always available; no Friday production changes.
- **Instrument before optimise.** No performance or growth optimisation is approved without baseline telemetry in place first.





**APPENDICES**

**Reference Materials**

*A. Glossary · B. Screen Inventory · C. MoSCoW Summary D. Acceptance Criteria Template · E. Points Economy · F. Notification Copy*


# **Appendix A. Glossary**

|**Term**|**Definition**|
| :- | :- |
|Aha Moment|A high-emotion, high-clarity moment in the product journey that makes the user feel the value viscerally — e.g. 'Full Security Unlocked' after all three biometrics are enrolled.|
|ALLaM|Arabic Large Language Model developed by SDAIA, optimised for Saudi Arabic dialect.|
|AR/EN|Arabic (Modern Standard + Saudi dialect) and English — the two supported interface languages.|
|ARPU|Average Revenue Per User (per customer, per month).|
|Authentica|KSA enterprise SSO provider used as the mandatory identity layer.|
|Beacon|A Bluetooth Low Energy (BLE) hardware device that validates employee presence inside a physical office.|
|BRD|Business Requirements Document — this document.|
|BSP|Business Service Provider — a WhatsApp-authorised reseller (e.g. Unifonic, Infobip).|
|CMEK|Customer-Managed Encryption Keys — encryption keys we (not GCP) control and rotate.|
|DPO|Data Protection Officer — statutorily required role under PDPL.|
|DXA|Twentieths of a point — Word's internal unit for widths (approx. 1440 DXA = 1 inch).|
|FR|Functional Requirement — a behavioural capability the system must deliver.|
|Geofence|Virtual perimeter around an office location; check-ins are only permitted inside it.|
|GOSI|General Organization for Social Insurance (KSA).|
|JTBD|Jobs To Be Done — the underlying goal a user hires the product to accomplish.|
|JWT|JSON Web Token — compact, signed token used for authentication.|
|KMS|Key Management Service — manages cryptographic keys.|
|MASVS|Mobile Application Security Verification Standard (OWASP).|
|me-central2|GCP region Dammam, KSA — our data-residency home.|
|MoSCoW|Prioritisation technique: Must / Should / Could / Won't.|
|MSA|Modern Standard Arabic — formal written Arabic.|
|Mudad|KSA Ministry of HR labour contract platform.|
|NFR|Non-Functional Requirement — qualities like performance, security, scalability.|
|Nitaqat|KSA Saudization programme tracking national workforce ratios.|
|North Star Metric|The single metric that best captures product-market fit for our business.|
|PDPL|Personal Data Protection Law (KSA 2023).|
|PII|Personally Identifiable Information.|
|RBAC|Role-Based Access Control.|
|RTL|Right-to-Left — text direction for Arabic, Hebrew, etc.|
|SDAIA|Saudi Data and AI Authority.|
|SLA|Service Level Agreement — contractual performance guarantee.|
|SSO|Single Sign-On.|
|SMB / SME|Small and Medium Businesses / Enterprises — our target segment.|
|Triple Biometric|Fingerprint + Face + Voice — the full security configuration that triggers the 'Full Security Unlocked' Aha Moment.|
|Voice ID|Biometric identification based on unique voiceprint.|
|WorkForce|The MVP product of avaiLo T2 platform — smart attendance.|
|WORM|Write Once Read Many — tamper-evident storage mode.|
|WPS|Wage Protection System (KSA).|


# **Appendix B. Screen Inventory**
Maps each screen delivered in the UI reference set (mobile mockups and phone renderings) to the functional requirements they support. This index is used by design, engineering, and QA during build and acceptance.
## **B.1 Onboarding & Activation**

|**Screen**|**Image Ref**|**FR IDs**|**State / Notes**|
| :- | :- | :- | :- |
|App Welcome (WorkForce — Smart Attendance, Simplified)|14|FR-A.02|4 value props, Get Started CTA, demo link.|
|Authentica — One tap. No password.|13|FR-B.01|256-bit encrypted · Zero knowledge · GDPR compliant.|
|Set up your company (Step 1 of 2)|12|FR-B.02, FR-B.03|Auto-detected office location; 50m–500m radius slider.|
|Fingerprint Setup (28%)|11|FR-C.02|Progressive scan; quality gating.|
|Voice Recognition intro|10|FR-C.04|3 value props incl. 'Works while wearing gloves'.|
|Voice Recognition recording (phrase)|16 (phone mockup)|FR-C.04|Phrase: 'My voice is my passport — check me in'.|
|Enhance Security — Face + Voice upgrade|9|FR-C.05|Anti-spoofing feature highlighted.|

## **B.2 Attendance Flow**

|**Screen**|**Image Ref**|**FR IDs**|**State / Notes**|
| :- | :- | :- | :- |
|Dashboard — Locked state|5|FR-D.07|Shows until first completed shift; CTA to check in.|
|Active Shift (Morning Shift, 0m of 8-hour)|8|FR-D.02|Progress bar + shift details + Check Out CTA.|
|Check Out — Early check-out warning (<30 min)|7|FR-D.04|Amber warning banner; requires fingerprint to confirm.|
|Shift Complete!|6|FR-D.05|Summary card + points earned + navigation CTAs.|

## **B.3 Gamification & Journey**

|**Screen**|**Image Ref**|**FR IDs**|**State / Notes**|
| :- | :- | :- | :- |
|Your Journey (Employee track, 3 of 8 milestones)|4|FR-E.01|Linear milestone list with point values; Start First Check-in CTA.|
|My Journey (Admin track, 8 of 12 milestones)|15 (phone mockup)|FR-E.01, FR-E.02|30 Balance · 1d Streak · Starter Badge; bottom sheet: boost check-in security.|
|My Journey (Admin track with Bronze Badge)|18 (phone mockup)|FR-E.01, FR-E.02, FR-I.04|60 Balance · 1d · Bronze; Connect Beacon Device +100 milestone visible.|
|Aha Moment — Full Security Unlocked (+30)|17 (phone mockup)|FR-C.06, FR-E.05, FR-E.07|Share button triggers viral loop.|
|Leaderboard (Individual / This Week)|3|FR-E.04|Podium top 3 + ranked list with streaks; 'You — Sarah' sticky footer.|

## **B.4 Profile & Settings**

|**Screen**|**Image Ref**|**FR IDs**|**State / Notes**|
| :- | :- | :- | :- |
|Profile — Sarah Mitchell (Admin, 60 pts, 3 check-ins, 3 biometrics)|19 (phone mockup)|FR-C.07, FR-J.01|Biometric security section shows all 3 modalities Active.|
|WhatsApp Summaries settings|1|FR-H.01|Toggle + number + Daily/Weekly + send time chips.|
|Schedule Invitation (Recipient + Channel + Template)|2|FR-F.01|In-app / Email channel; Send at date-time picker.|


# **Appendix C. MoSCoW Summary**
All functional requirements consolidated by priority. Must-haves form the MVP launch scope; Should-haves target the first 3 months post-launch; Could-haves are opportunistic; Won't-have items are explicitly out of scope for v2.0.
## **C.1 Must-Have (MVP Launch)**

|**FR ID**|**Name**|**Module**|
| :- | :- | :- |
|FR-A.02|App Welcome / First Run|Acquisition|
|FR-A.03|Role Detection (Admin vs Employee)|Acquisition|
|FR-B.01|Authentica SSO|Auth & Setup|
|FR-B.02|Company Setup (Step 1)|Auth & Setup|
|FR-B.03|Timezone & Work Week|Auth & Setup|
|FR-B.04|Company Code|Auth & Setup|
|FR-C.01|Biometric Privacy Notice|Biometric|
|FR-C.02|Fingerprint Enrolment|Biometric|
|FR-C.03|Face Recognition + Anti-spoofing|Biometric|
|FR-C.07|Biometric Management (view, revoke, re-enrol)|Biometric|
|FR-D.01|Check-In|Attendance|
|FR-D.02|Active Shift View|Attendance|
|FR-D.03|Check-Out|Attendance|
|FR-D.04|Early Check-Out Detection|Attendance|
|FR-D.05|Shift Complete|Attendance|
|FR-D.07|Dashboard Lock State|Attendance|
|FR-D.08|Offline Queue|Attendance|
|FR-E.01|Journey Map (Admin 12 + Employee 8)|Gamification|
|FR-E.02|Points Economy (Balance + Total)|Gamification|
|FR-E.05|Aha Moments Framework|Gamification|
|FR-F.01|Scheduled Invitations|Team Mgmt|
|FR-F.02|Employee Directory|Team Mgmt|
|FR-H.01|WhatsApp Digest|Notifications|
|FR-H.02|Push Notifications|Notifications|
|FR-J.01|RBAC|Compliance|
|FR-J.02|PDPL + KSA Data Residency|Compliance|
|FR-J.03|Audit Log|Compliance|
|FR-J.04|Bilingual AR/EN|Compliance|

## **C.2 Should-Have (Months 1-3 Post-Launch)**

|**FR ID**|**Name**|**Module**|
| :- | :- | :- |
|FR-A.01|Landing Page|Acquisition|
|FR-C.04|Voice Recognition|Biometric|
|FR-C.05|Multi-Biometric Upgrade Nudge|Biometric|
|FR-C.06|Full Security Unlocked Aha Moment|Biometric|
|FR-D.06|Shift Types (Morning / Night)|Attendance|
|FR-E.03|Streaks|Gamification|
|FR-E.04|Leaderboard (Individual + Team)|Gamification|
|FR-E.07|Share & Viral Loops|Gamification|
|FR-F.03|GPS Mismatch Approval|Team Mgmt|
|FR-F.04|Leave & Excuse Requests|Team Mgmt|
|FR-F.05|Approvals Inbox|Team Mgmt|
|FR-G.01|Personal Daily Report|Dashboards|
|FR-G.02|Team Dashboard (Mobile)|Dashboards|
|FR-G.03|Web Dashboard|Dashboards|
|FR-H.03|In-App Notification Inbox|Notifications|
|FR-I.01|Beacon Hardware Spec|Beacon|
|FR-I.02|Beacon Pairing Flow|Beacon|
|FR-I.03|Beacon-Aware Check-in|Beacon|
|FR-J.05|Renewal Reminder (M7)|Compliance|

## **C.3 Could-Have (Opportunistic)**

|**FR ID**|**Name**|
| :- | :- |
|FR-E.06|Character & Voice (mascot / tone system)|
|FR-G.04|Custom Reports & Exports|
|FR-H.04|Admin System Alerts|
|FR-I.04|Beacon Gamification Milestone|
|FR-J.06|Reset Journey (admin-only)|

## **C.4 Won't-Have (v2.0 — Deferred)**
- Payroll disbursement (WPS integration) — Phase 2.
- Performance reviews and OKRs — Phase 2.
- Learning & Development content — Phase 2.
- Rewards marketplace — Phase 2.
- Multi-branch / franchise dashboards — Phase 2.
- Conversational HR agent — Phase 2.
- Direct Mudad / GOSI / Nitaqat / WPS / Absher integrations — Phase 2.


# **Appendix D. Acceptance Criteria Template**
Every FR ships with a structured acceptance criteria card. This template is the minimum bar. Individual FR cards are maintained in the engineering backlog and tracked to release.

|<p>**Template Structure**</p><p>ID — unique FR identifier (e.g. FR-D.01).</p><p>Title — human-readable feature name.</p><p>User Story — As a [role], I want [capability], so that [outcome].</p><p>Preconditions — system and data state required before the scenario.</p><p>Happy Path — step-by-step expected behaviour.</p><p>Alternative Paths — non-happy flows: validation errors, network issues, offline, permission denials.</p><p>Acceptance Criteria — Given / When / Then scenarios (minimum 3).</p><p>Non-Functional Criteria — performance, accessibility, localisation expectations.</p><p>Telemetry — events emitted (name + properties).</p><p>Out of Scope — explicitly excluded behaviours for this FR.</p>|
| :- |

## **D.1 Worked Example — FR-D.01 (Check-In)**

|**Field**|**Value**|
| :- | :- |
|ID|FR-D.01|
|Title|Check-In|
|User Story|As an Employee, I want to check in using my fingerprint from inside the geofence, so that my attendance is recorded without manager intervention.|
|Preconditions|Employee account activated · At least one biometric enrolled · Valid session · Device GPS enabled.|
|Happy Path|1\. Tap 'Check In' on Home. 2. App captures GPS + presents biometric prompt. 3. On scan success, Check-in posted. 4. Success screen shows points earned + Shift view opens.|
|Alt: Outside geofence|Show 'You are outside the office area' with manager-approval CTA (FR-F.03).|
|Alt: Biometric fails 3x|Offer fallback PIN (admin-configurable) or 'Request manager override'.|
|Alt: Offline|Queue locally, display 'Pending sync' badge, reconcile within 60s of reconnection.|
|AC-1|Given a valid user inside the geofence, when biometric scan succeeds, then a CheckIn record is created with idempotency key and points are awarded.|
|AC-2|Given a duplicate idempotency key, when the check-in is retried, then the server returns the original record without creating a duplicate.|
|AC-3|Given a GPS accuracy > 100m, when the user attempts to check in, then a warning is displayed and the check-in is flagged for review.|
|NFR|p95 end-to-end < 1.5s on 4G; UI accessible at WCAG AA; all copy localised AR/EN.|
|Telemetry|checkin\_attempted, checkin\_succeeded, checkin\_failed (reason), checkin\_offline\_queued.|
|Out of scope|Payroll hours calculation, overtime calculation, multi-shift stitching.|


# **Appendix E. Points & Gamification Economy**
Single source of truth for point awards, badges, streak mechanics, and anti-gaming rules. Any change to point values requires Product Lead approval; changes are versioned and migrated forward — historical ledger rows are never mutated.
## **E.1 Points Per Event**

|**Event**|**Track**|**Points**|**Frequency / Cap**|
| :- | :- | :- | :- |
|Account Created|Both|+25|Once per account|
|Login via Authentica|Both|+25|Once per account|
|Fingerprint Enrolled|Both|+50|Once per account|
|Face Recognition Enrolled|Both|+25|Once per account|
|Voice Recognition Enrolled|Both|+25|Once per account|
|Full Security Unlocked (Aha)|Both|+30|Once per account|
|Company Setup Completed|Admin only|+75|Once per company|
|First Employee Invited|Admin only|+50|Once per admin|
|Add Team Members (10 active)|Admin only|+75|Once per admin|
|Connect Beacon Device|Admin only|+100|Once per beacon, max 5 awards|
|First Check-In|Both|+100|Once per account|
|On-Time Check-In|Both|+10|Once per shift, max 1/day|
|Full Shift Completed|Both|+20|Once per shift|
|5-Day Streak|Both|+150|Every 5-day interval|
|10 Shifts in a Month (Team Player)|Both|+200|Once per month|
|2,000 Lifetime Points (Points Master)|Both|+300|Once per account|
|Referral — friend joins + completes first shift|Both|+100|Per referral, no cap|

## **E.2 Balance vs Total**

|**Concept**|**Description**|**Resets?**|
| :- | :- | :- |
|Balance Points|Spendable currency (Phase 2 rewards marketplace). Represents earned but unspent points.|Decreases on spend; never auto-resets.|
|Total Points|Lifetime accumulation. Used for badge tiers and all-time leaderboards.|Never resets.|
|Streak Days|Consecutive working days with at least one on-time check-in.|Resets on a missed working day; admin-configurable grace period.|

## **E.3 Badge Tiers**

|**Badge**|**Tier**|**Threshold (Total Points)**|**Visual**|
| :- | :- | :- | :- |
|Starter|1|0 – 99|Grey outline|
|Bronze|2|100 – 499|Bronze metal|
|Silver|3|500 – 1,499|Silver metal|
|Gold|4|1,500 – 4,999|Gold metal with shine|
|Platinum|5|5,000+|Platinum with subtle animation|

## **E.4 Anti-Gaming Rules**
- Geofence enforcement — all on-time check-in points require a valid geofence or Beacon presence.
- Biometric required — points cannot be earned via PIN-only check-ins except when admin-approved (e.g. sensor failure).
- One idempotent ledger row per event — duplicate events are de-duplicated server-side.
- Daily caps — no single day can earn more than 300 points excluding one-time milestones.
- Fraud monitoring — anomalous earning patterns (new accounts earning streak milestones in days) flag for review.
- Reset Journey — admin function zeros out current milestones but NOT ledger; full audit trail retained.
- Leaderboard dignity — only top 10 publicly ranked; below rank 10, users see only their position and neighbours.


# **Appendix F. Sample Notification Copy (AR + EN)**
Canonical copy library. All notifications are drafted in Saudi dialect first, then localised to MSA-leaning formal Arabic for official documents. English copy is designed to be concise and warm — neither corporate nor overly casual.
## **F.1 Onboarding**

|**Trigger**|**EN**|**AR (Saudi dialect)**|
| :- | :- | :- |
|Welcome — first open|Welcome to WorkForce. Clock in from anywhere — your identity is your key.|أهلاً فيك في WorkForce. سجّل حضورك من أي مكان — هويتك هي مفتاحك.|
|First biometric enrolled|Nice — your fingerprint is locked in. You earned +50 points.|تمام — بصمتك محفوظة. كسبت ٥٠ نقطة.|
|Full Security Unlocked (Aha)|Triple-layer security activated. Fingerprint, face, voice — you're locked in. +30 points.|حمايتك صارت ثلاثية. البصمة، الوجه، والصوت — مضمون تماماً. ٣٠ نقطة.|

## **F.2 Check-In & Shifts**

|**Trigger**|**EN**|**AR (Saudi dialect)**|
| :- | :- | :- |
|First check-in success|You're in. Great first shift, {name}. +100 points.|تم تسجيل حضورك. أول مناوبة، يعطيك العافية {الاسم}. ١٠٠ نقطة.|
|On-time streak +1|On time 3 days in a row. Keep it going.|على الوقت ٣ أيام متتالية. كمّل.|
|Early check-out warning|You've been checked in for less than 30 minutes — an early check-out notice will be recorded.|سجلت حضور قبل أقل من ٣٠ دقيقة — راح يتسجل انصراف مبكر.|
|Shift complete|Shift complete. Great work — see your summary.|انتهت المناوبة. شكراً على جهدك — شوف الملخص.|

## **F.3 WhatsApp Digest (Weekly Example — Arabic)**

|<p>**Weekly Digest — Monday 09:00 — Admin**</p><p>صباح الخير أستاذ خالد 👋</p><p>ملخص الأسبوع لفريق شركة النور التجارية:</p><p>• الحضور: ٩٤٪ على الوقت (ارتفاع ٣٪ عن الأسبوع الماضي)</p><p>• أفضل ٣ موظفين التزاماً: سارة، أحمد، نورة</p><p>• انصرافات مبكرة: ٢ (يحتاج مراجعة)</p><p>• إجازات معلّقة: طلب واحد بانتظار موافقتك</p><p></p><p>اضغط هنا للتفاصيل الكاملة 👇</p>|
| :- |

## **F.4 Leave & Approvals**

|**Trigger**|**EN**|**AR (Saudi dialect)**|
| :- | :- | :- |
|Leave request submitted|Leave request sent to your manager. We'll notify you on a decision.|تم إرسال طلب الإجازة لمديرك. راح نخبرك بالقرار.|
|Leave approved|Your leave request was approved. Enjoy the time off.|تمت الموافقة على طلب إجازتك. استمتع بإجازتك.|
|Leave declined|Your leave request wasn't approved this time. Your manager added a note.|طلب إجازتك ما تمت الموافقة عليه هالمرة. مديرك كتب ملاحظة.|
|GPS mismatch — pending approval|Your check-in is outside the geofence. Waiting for manager approval.|تسجيل حضورك خارج نطاق المكتب. بانتظار موافقة المدير.|

## **F.5 Gamification**

|**Trigger**|**EN**|**AR (Saudi dialect)**|
| :- | :- | :- |
|Badge earned — Bronze|Bronze badge unlocked. 100 points total. Next stop: Silver.|حصلت على الوسام البرونزي. ١٠٠ نقطة. الهدف الجاي: الفضي.|
|5-day streak milestone|5-day streak. You're on fire. +150 points.|٥ أيام متتالية. ماشاء الله عليك. ١٥٠ نقطة.|
|Referral success|{friend\_name} joined thanks to you. +100 points — pass it on.|{اسم\_الصديق} انضم بفضلك. ١٠٠ نقطة — واصل التوصية.|
|Leaderboard — rank jump|You moved from #7 to #4 this week. Two more to the podium.|صعدت من رقم ٧ إلى رقم ٤ هذا الأسبوع. اثنين بس ويوصلك المنصة.|

## **F.6 Copy Principles**
- Short. WhatsApp messages cap at 4 lines; push notifications at 80 characters.
- Warm but not saccharine. Avoid excessive emoji; 1 emoji per message maximum except digest previews.
- Saudi dialect first. 'تمام', 'يعطيك العافية', 'كمّل' — natural, not formal.
- Action-oriented endings. Every message that needs a response has a clear CTA.
- Never blame. On failures, language assumes the system erred, not the user.
- Respect the hour. Push notifications only between 06:00–22:00 local unless urgent.


CONFIDENTIAL — avaiLo T2 — BRD v2.0 — Page 1 of 2
