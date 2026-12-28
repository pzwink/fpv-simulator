# Neo FPV Practice Field (English)

An English translation of [khlin712/fpv-simulator](https://github.com/khlin712/fpv-simulator).
All credit for the simulator goes to the original author.

A free practice simulator for the DJI Neo 2, flown with the RC-N3 remote (or the keyboard).

**Play in English:** https://pzwink.github.io/fpv-simulator/ (the [original in Chinese](https://khlin712.github.io/fpv-simulator/))

**Mac app (original, in Chinese):** [download from Releases](https://github.com/khlin712/fpv-simulator/releases/latest) — first launch: right-click the app → Open.

- Flight modes C / N / S (GPS, auto-brake) and A / M (FPV angle / acro)
- Gate races Lv1–Lv7, waypoint route, figure eight, brake and slalom drills, orbit and dolly shots
- RC-N1, RC-N2 and RC-N3 over USB-C via Web Serial (Chrome or Edge on a desktop)
- RC Motion 3 over WebUSB (experimental; Windows needs the WinUSB driver)

- Two aircraft: DJI Neo 2, and DJI FPV (27 m/s in S, about 39 m/s in M). The real DJI FPV does not work with the RC-N3; the simulator lets you practise its speed with it
- Four places: the training field, the Interlagos circuit at 1:1 with its real 43 m of relief, and the campus of National Taiwan University at 1:1 (building outlines, roads, ponds and royal palms from OpenStreetMap; fronts, old trees, lamps and parked cars modelled after how the place looks from the street), and an Ohio neighbourhood at 1:1 (streets and outlines from OpenStreetMap; roofs, chimneys, porches, trees, relief and overhead lines from a public laser scan; wall materials, rough age, number of families and roof colours from public records; paint, windows, doors and porches of most fronts noted down by eye from the county’s public photographs, sides and backs made up; a school, a library, town halls, churches, a tower of flats and some seventy shops, banks and offices modelled by hand; the flight starts on a high-school football field, and the school’s front doors stand open: inside is an invented practice hall with hoops, tunnels, bars, slalom poles, windows and landing blocks, free to fly or as a timed course; the doors of the tall church stand open too, onto an invented nave with a course of its own; on the field a kid strolls along reading, whom no drone can catch; and through a ragged hole in the lawn south of the school one can dive into an invented cavern with a river of lava, where a dragon sleeps on its gold: bump into it and it wakes and strikes at the drone, always missing; the shut gate at the cavern’s far end lets a drone through after all, onto a quiet street, behind one of whose houses two children jump on a trampoline, one of them with horns; one front door along the streets stands open, and behind it lies no hallway but a still sea under a black hole that bends the starlight, a ringed planet and whales made of stars, where lights gather round whoever stops to hover; on the school’s car park stands a show of sixteen famous sports cars from 1955 to 2023, more of them hide along the streets among 36 everyday models of real makes, from hatchbacks and vans to pickups and electric cars; their paint mirrors the surroundings live, and flying up to one shows its name, year and figures). The race cars' speed can be matched to the aircraft or set to 30 / 50 / 75 / 100 % of the real pace

Keyboard: `Space` arm / land, `W S` up / down, `A D` yaw, arrow keys to fly, `Tab` settings.

The `mac-app/` folder builds a standalone Electron app for macOS (`bash mac-app/build.sh`).

Data: circuit centre line from [f1-circuits](https://github.com/bacinger/f1-circuits) (MIT, © Tomislav Bacinger), campus and neighbourhood outlines © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL), neighbourhood relief, roof shapes and trees from the [USGS 3D Elevation Program](https://www.usgs.gov/3d-elevation-program) (public domain), its wall materials and roof colours from public county and State of Ohio data, heights of the circuit from NASA SRTM via [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), materials from [Poly Haven](https://polyhaven.com) (CC0). See `assets/CREDITS.txt`. Not affiliated with DJI, Formula 1 or National Taiwan University.


## Two players

One drives a race car, the other flies and films it, on two computers (circuit or
training field). Settings → Practice → Two players: one opens a room, the other types the
6-character code. The free public PeerJS server introduces the two computers to each
other (it sees their network addresses); after that the data goes straight between
them over WebRTC. There is no relay, so some strict networks cannot connect.
Driving: WASD / arrows, a gamepad, or a DJI remote.
