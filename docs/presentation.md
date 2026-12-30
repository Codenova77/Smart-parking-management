# A five-minute ParkZen demonstration

Use demo mode. Keep one window open or use three tabs in the same browser. The profile button changes the role in one tab at a time. Keep the **Park now** setting so the owner can verify entry immediately.

| Time | Show | What the audience should notice |
| --- | --- | --- |
| 0:00 | The map and pricing | A driver can compare spaces listed by different owners. The demo data is fictional. |
| 0:30 | Meera, the owner | Select **List a space**, then publish **Campus Garage** near Civic Centre, Bhilai. Choose Car, six bays, ₹30/hour and 00:00 to 24:00. Click the entrance on the map. |
| 1:20 | Aarav, the driver | Search for Campus Garage, choose two hours, pick P01 and confirm the simulated ₹60 payment. Note the ticket code. |
| 2:10 | Zoya, another driver | Select the same garage and time. P01 is unavailable, but P02 can still be booked. |
| 2:45 | Meera at the gate | Find the Campus Garage reservation. Try an incorrect ten-character code, then enter the driver's actual code. Occupancy increases by one. |
| 3:30 | Checkout | Note the current earnings, then check out P01. Earnings rise by ₹60, occupancy drops and the bay can be selected again. |
| 4:10 | Code and design | Open `public/parking.js` to explain the overlap check and `api/parking.js` to show the revision condition. Explain why real payments and sensors are outside the project. |

Use the profile menu to restore the examples before another presentation. Reset only when you are ready to discard local demo records.

## Viva questions

**How do you prevent double bookings?**

Two intervals conflict when each begins before the other ends. In shared mode, the server checks this rule against a revision of the market. A write succeeds only if that revision still matches. A competing request must reread and validate the new state.

**Why can a 10:00 booking start when the previous booking ends at 10:00?**

The end is excluded. A 09:00 to 10:00 booking consumes no time after 10:00. A 09:59 start would overlap.

**What if the driver never arrives?**

The reservation blocks that time window. After the end it is marked expired and earns nothing. A checked-in vehicle is treated as completed at the booked end if there was no manual checkout. Physical overstays need an attendant or sensor.

**What does the QR prove?**

It encodes the ticket code. The owner submits it for the selected booking, and the system checks the owner, time and code. A copied image could be presented by someone else, so it is not proof of identity.

**How is the price calculated?**

The hourly rate is multiplied by the reserved duration in hours and rounded up to the next whole rupee. At ₹31/hour, half an hour costs ₹16. The client displays the quote and the server recomputes it.

**Why do the map and the car park look different?**

The map locates the entrance. The numbered layout is a schematic generated from capacity, without any claim to reproduce the actual physical layout.

**How does the demo differ from a deployment with accounts?**

The demo uses fictional profiles with local browser storage. MongoDB mode verifies a password, sets a signed session cookie and checks ownership on the server. It works across devices.

**Where would this design reach its limit?**

A single market document makes conflicting changes easy to handle for a class demonstration. As bookings grow, unrelated locations contend for that document. A larger deployment could partition by location and day and store historical records separately.
