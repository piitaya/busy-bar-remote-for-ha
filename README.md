# Remote for HA

Control the Home Assistant devices you use every day from the wheel of your BUSY Bar.

![Remote for HA on the BUSY Bar](docs/demo.gif)

Give a label to the entities you want in Home Assistant and they show up as one list on the bar. Turn the wheel to pick one and press Start to switch it on or off. Press OK to fine-tune it: brightness, color, shutter position, fan speed, volume, target temperature or any number.

## Setup

1. In Home Assistant, add a label to the entities you want on the bar, for example `BUSY Bar`.
2. In your Home Assistant profile, open the Security tab and create a long-lived access token.
3. On the BUSY Bar, open the app's settings and fill them in.

| Setting                       | Value                                                                      |
| ----------------------------- | -------------------------------------------------------------------------- |
| Home Assistant URL            | the address of your Home Assistant, for example `http://192.168.1.10:8123` |
| Long-lived access token       | the token from step 2                                                      |
| Label of the entities to show | the label's name or id, in any case: `BUSY Bar` and `busy_bar` both work   |
| Language                      | English or French, or the language of Home Assistant (the default)         |

Until the URL and token are set, the app says it is not set up and Start opens a demo home, so every screen can be tried without Home Assistant. The demo sends nothing over the network, and Back goes back to the setup screen.

The app needs BUSY Bar firmware 1.4.1 or later: on 1.3.1, the bar restarts when it reads the empty `Server` header Home Assistant sends. It only talks to your Home Assistant, over your network.

## Using it

| Screen | Wheel            | OK                         | Start    | Back             |
| ------ | ---------------- | -------------------------- | -------- | ---------------- |
| List   | pick an entity   | adjust it; hold to move it | on / off | quit             |
| Adjust | change the value | next setting               | on / off | back to the list |
| Option | choose an option | set it                     | set it   | set it           |
| Move   | move the entity  | drop it                    |          | cancel           |

Entities are sorted by area, in your Home Assistant area order, then by name. Entities without an area come last. The back display shows the entities around the selected one and the controls of the current screen.

Since the bar's memory is limited, the app shows at most 50 entities. Keep the label for the devices you use every day.

Lights and volume follow the wheel as you turn it. Other values are sent once you stop turning. The option of a select is different: picking one can start automations, so it is only sent when you press Start, OK or Back. Going back to the option you started from sends nothing. The adjust screen goes back to the list after 15 seconds without input, and for a select that sends nothing.

To change the order, hold OK on an entity, turn the wheel to move it and press OK to drop it. The order is kept on the bar, and entities you label later are added at the end.

A ring spreads around the icon when Start or a select sends something. Icons move while a device works. A fan turns, faster at higher speeds, and a playing speaker sends out waves. A thermostat shows a flame while heating, a snowflake while cooling, turning blades while ventilating and bubbles while drying, like a humidifier at work. Every kind of cover moves while it opens or closes, water runs through a valve that moves, and dots go around while a script runs. Binary sensors move when they report something: a smoke, gas or problem alert blinks red, a motion or presence sensor breathes and a leak sensor drips.

The list refreshes every 3 seconds, so changes made elsewhere show up on the bar. When Home Assistant can't be reached, the app says so and tries again every 15 seconds.

## Supported entities

| Domain                    | Start                    | OK                                               |
| ------------------------- | ------------------------ | ------------------------------------------------ |
| `light`                   | on / off                 | brightness, color, saturation, white temperature |
| `switch`, `input_boolean` | on / off                 |                                                  |
| `automation`              | on / off                 |                                                  |
| `fan`                     | on / off                 | speed                                            |
| `cover`, `valve`          | open / close / stop      | position                                         |
| `media_player`            | play / pause, or turn on | volume                                           |
| `climate`                 | on / off                 | target temperature                               |
| `humidifier`              | on / off                 | target humidity                                  |
| `input_number`, `number`  |                          | value                                            |
| `scene`, `script`         | run                      |                                                  |
| `button`, `input_button`  | press                    |                                                  |
| `select`, `input_select`  |                          | option                                           |
| `sensor`, `binary_sensor` |                          |                                                  |

OK only offers what the device supports: a light without color skips hue and saturation, a shutter without a position setting has none. When there is nothing to adjust, OK does the same as Start. Sensors show their value in the list. Binary sensors use the words and icon of their device class: a door shows Open or Closed, a leak sensor Wet or Dry.

## Development

The app runs in [BUSY Bar Emulator](https://github.com/busy-app/busybar-emulator). `AGENTS.md` lists its commands.

| Command                | Description                       |
| ---------------------- | --------------------------------- |
| `npm test`             | runs the unit tests               |
| `npm run typecheck`    | checks the types                  |
| `npm run format`       | formats the code with Prettier    |
| `npm run format:check` | checks the formatting, as CI does |
| `npm run build`        | builds the package into `dist/`   |

The animations in `src/animations` are drawn by `tools/make-art.py` and packed with the encoder of [busybar-firmware](https://github.com/busy-app/busybar-firmware). It needs Python 3.10 or later with Pillow and colorlog, and a copy of the firmware: `FIRMWARE=<path to busybar-firmware> python3 tools/make-art.py`.

### Layout

```
src/
├── main.ts       entry point: settings, saved order, input, quit
├── app.ts        screens, wheel and buttons, refresh loop
├── demo.ts       demo home opened from the setup screen
├── timers.ts     named timers, all stopped on quit
├── i18n.ts       English and French texts
├── domain/       entity model, wheel steps, service calls, order
├── ha/           Home Assistant requests: entities template, config
├── ui/           front and back screens, icons, animations, colors, display updates
└── animations/   .anim files played by the firmware
test/             unit tests (Vitest)
tools/            make-art.py, draws the animations
```

### Releasing

Pushing a git tag matching the manifest `version` (for example `0.1.0`) builds the app and attaches `<id>-<version>.tgz` to a GitHub release. The release fails when the tag differs from the manifest `version`.

## License

MIT. Remote for HA is an independent app, not affiliated with or endorsed by Home Assistant or the Open Home Foundation.
