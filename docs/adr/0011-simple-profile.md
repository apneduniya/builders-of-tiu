# 0011: Profiles open simple, with every stat one switch away
- Status: accepted (Adarsh, 22 Dec 2026)

## Context
A visitor who knew the site called the profile "very flooded". A typical one was 6.3 phone screens with 149 numbers, explained the score before saying who the person is, and put projects last. Most people have no LeetCode, yet every visitor read a section saying so.

## Decision
- The default is the simple view: level, BQ, rank and LeetCode as four facts, up to three things the person did, projects, the activity calendar and the latest three events.
- "All stats" adds everything else below. It changes nothing above it.
- Both views are in the page's HTML and an attribute on `<html>` picks one before the first paint, so switching is instant and nothing flashes.
- `?view=all` in a link wins, then the visitor's last choice on this device, then simple.
- Prompts for the owner (next step, "No LeetCode linked") show only to the owner.

## Considered
- **The owner picks the default:** the people who would turn it on know the site best and their visitors don't, and profiles would open differently for no visible reason. An owner can share the `?view=all` link.
- **Tabs per topic:** hides projects or activity behind a choice the visitor can't make yet.
- **A brick skyline of the year on top:** striking, but it needed a caption to be understood and competed with the home page.
