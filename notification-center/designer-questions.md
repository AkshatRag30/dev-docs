# Notification Centre: questions for the designer

Figma section 208:16478 (file hq6HmB04UFUlFiJp9f9eGv). Ready to send; not sent yet. The frontend is being built with the default shown under each question, so any answer can be swapped in later. Updated 15 Dec: each question says whether its default is already built.

Already decided by the product side (no need to ask): the page lives at `/notifications`; Auctions, Offers, Rewards and Mentions show a Coming soon label for now; the tabs are visual only for now; the header bell is on hold.

1. **The third group is titled "Domain Transferred"**, but it holds a bid, an auction reminder and a reward. Is it meant to be a date, like "May 17"? Our default: groups are Today, Yesterday, then the date. **Built in phase 2.**

2. **Mobile "Category" button** (208:18325): when tapped, should it open a small dropdown with checkboxes, or a sheet from the bottom with checkboxes and an Apply button (like History's filter sheet)? Our default: a dropdown that applies straight away. **Built in phase 3** (shown on phones and tablets).

3. **Sort**: only "Newest" is drawn. Is "Oldest" the only other option? Our default: Newest and Oldest. **Built in phase 3.**

4. **"Unread only" on the Unread tab** does nothing there. Hide it on that tab? Our default: hidden. **Not needed yet:** the tabs are visual only for now, so the Unread tab can't be opened.

5. **Clicking a notification**: does it go to the related page (the domain, the receipt, My Domains) and mark the item as read? Our default: yes to both. **Built in phase 3**: opening marks it read; going to the page waits for real notifications with a destination.

6. **Mark all as read**: it isn't drawn. Do we want it, and where (next to the filters, or at the top of each day group)?

7. **Long lists**: the frame shows about ten rows. "Load more" button under the last group, or load more while scrolling? Our default: Load more, 20 at a time. **Not built yet** (the sample list is short).

8. **Empty states** aren't drawn: no notifications yet, nothing matches the filters. Could we get a frame for each (light and dark)? **Built in phase 2** with our own wording, approved 14 Dec (`wording/list-states-wording.html`); a designed frame would replace it.

9. **Tablet** (768 to 1039px) has no frame. Our default, like History: the rail goes under the list, with Notification Settings and Need help side by side.

10. **Mobile has no Notification Settings or Need help card.** Is that on purpose? Our default: follow the frame (none on mobile).
