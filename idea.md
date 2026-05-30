# The Bridge: Migrant Worker Safety and Truth Engine

## DataForGood Nepal Hackathon 2026

**Track 9: Migrant Workers and Remittance Economy**

---

## The Persona: Ram Bahadur Thapa

Ram is 27 years old and lives in Sindhupalchok Ward 4, Nepal. He is married with two kids aged 3 and 6, and cares for his aging mother. His income is just NPR 12,000 a month from local farming and daily wage construction. He studied up to Class 10 but did not pass his SLC exams. He owns a basic Android smartphone, reads Nepali slowly, and mostly uses WhatsApp and Facebook.

A village broker promised Ram a job in Iran doing construction work for NPR 45,000 a month. Because he has no way to verify this, Ram borrowed NPR 80,000 from three relatives, signed paperwork he couldn't fully read, and said yes. He leaves in three weeks. He made a blind choice because he had no access to real information.

Our tool answers the one question that can protect his family's future:

**Is this destination and this agency actually safe and fair, and if not, where should I go instead?**

---

## The Problem Statement (The Reality Gap)

Ram is about to risk his physical safety and financial stability based entirely on the word of a broker who is profiting from his departure. The data needed to protect him exists, but it is scattered across confusing portals that no first-time migrant can navigate.

* **Illegal Recruitment Fees:** The legal government cap for a recruitment fee is NPR 10,000. Ram was charged NPR 80,000, meaning he is 8 times the legal limit in debt before earning a single rupee abroad.
* **Fraudulent Agencies:** The Department of Foreign Employment (DoFE) suspended 580 manpower agencies for fraud in 2024 alone. Ram's agency is on a blacklisted registry buried deep in a government portal.
* **Wage Deception:** The International Labour Organization (ILO) median wage for his job in Iran is NPR 28,000, not NPR 45,000. The broker lied to him by 60%.
* **Dangerous Destination:** Iran has active conflict zones, a limited Nepali embassy presence, and no bilateral labor agreement.
* **Blocked Remittances:** International banking sanctions mean Ram cannot send money home through formal channels like IME. He will be forced to use unregulated hundi networks. This leaves his wife financially blind, forcing her to borrow from neighbors when gaps happen.

**741,000 Nepalis** made Ram's decision last year. **1,346 of them did not come home.** The data that could have protected them existed, but nobody built the bridge. We are building it.

---

## Core Web App Features

### Before Leaving: Pre-Check (The Truth Engine)

* **Recruiter Legitimacy Check:** Checks agency name against DoFE registry, flags complaints, suspensions, and fee violations.
* **Destination Safety Scorer:** Aggregates conflict data, travel advisories, and worker death statistics into a 0–100 safety score.
* **Wage Reality Gap:** Visual comparison between promised wages and ILO median wages.
* **Alternative Route Advisor:** Suggests safer destinations like Qatar, UAE, or Malaysia ranked by safety and remittance access.

---

### While Abroad: Send Money Smart

* **SMS Parser Prototype:** Detects remittance messages automatically (concept feature).
* **Shared Family Dashboard:** Real-time remittance tracking for families in Nepal.
* **Cheapest Corridor Router:** Finds lowest-cost legal remittance providers using World Bank data.

---

### Coming Home: The Skill Bridge

* **Experience Mapper:** Converts job experience into structured input.
* **NOC Code Translator:** Maps experience to Nepal National Occupational Classification codes.
* **Skill Profile Generator:** Creates digital CVs and matches returnees with domestic opportunities.

---

## Technical Architecture and Data Engine

### Framework

* Next.js (React) for frontend + backend API routes in one codebase

### Styling

* Tailwind CSS for mobile-first design
* Android-style UI frame for laptop view
* Color system optimized for low-literacy users (red/yellow/green signals)

### Data Layer

* Local JSON store for hackathon-speed lookups

### Data Ingestion Sources

* Nepal DoFE agency registry
* ACLED conflict events
* ILO wage datasets
* World Bank remittance pricing

### Core Engine Logic

* Fraud classification on recruitment agencies
* Destination safety scoring model
* Wage comparison engine
* Baseline assumption: broker truthfulness
* System goal: outperform broker-provided information every time

---

## Sensitive Data Compliance and Limitations

* All risk and safety scores use aggregated public datasets only
* No individual worker, family, or recruiter is personally identified
* Unreported fraud or informal events may not be captured
* SMS parser is a visual mockup; full version requires mobile integration

---

## The 30-Second Judge’s Answer

Nepal DoFE registry, ACLED conflict data, ILO wages, and World Bank remittance prices go in.

Recruiter risk scores, destination safety scores, wage reality gaps, and cheapest remittance routes come out.

Our baseline is trusting the broker completely — what Ram is doing right now.

We beat that baseline every single time someone looks up Iran.
