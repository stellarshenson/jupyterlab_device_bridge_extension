# Defects - jupyterlab_device_bridge_extension

Defects of the device bridge: what fails, how to reproduce it, its root cause and the attempts to fix it. Criteria: `docs/acc-crit-device-bridge.md`. Design: `docs/design.md`.

## Authors

- `@kj` Konrad Jelen

## Grants, authentication and ownership `SEC`

Grants of the browser, which tab owns a device, and who may act on it

- [x] `DEF-SEC-1` **Forget in a second tab revokes the grant of another port** - MEDIUM; two ports with equal vendor and product id, both held by tab 1; tab 1 detaches one, tab 2 forgets it: the browser grant of the other port is revoked too; cause: a refused claim carried no device name; fix: `DeviceManager._claim` sends it; `jupyterlab_device_bridge_extension/manager.py`
  - evidence: galata serial.spec.ts 'ACC-SERIAL-19 forget in a second tab revokes the grant of that port only, when another port has the same ids': red on build 0.6.3 (logs/galata-def-serial-1-red.log), green on build 0.6.4 in the whole suite, 38 passed (logs/galata-suite-1.log); pytest test_manager.py::test_acc_sec_94_a_key_another_tab_holds_is_refused asserts the name
  - root-cause: 2026-10-12T05:22:05Z @kj server answers a refused claim without the device name; the grant of the refused tab keeps name null, so `DeviceBridgeModel._grantsFor` matches grants to a device by vendor id, product id and serial number; both ports match and `forget` revokes both grants
  - repro: galata serial.spec.ts 'ACC-SERIAL-19 forget in a second tab revokes the grant of that port only, when another port has the same ids': fails on build 0.6.3 with grants [] where [the other port] is expected
  - test-tags: FUNCTIONAL, UNIT
  - log: 2026-10-12T05:21:53Z @kj added
  - log: 2026-10-12T05:29:59Z @kj closed: fixed: the server sends the device name with a refused claim (`DeviceManager._claim`), the worker keeps it and the model finds the grant by name
  - log: 2026-10-12T05:30:12Z @kj edited text "two ports with equal vendor and product id, both held by tab 1; tab 1 detaches one, tab 2 forgets it: the browser grant of the other port is revoked too, while tab 1 holds that port; against ACC-SERIAL-19; cause under investigation; `src/model.ts`, `jupyterlab_device_bridge_extension/manager.py`" -> "two ports with equal vendor and product id, both held by tab 1; tab 1 detaches one, tab 2 forgets it: the browser grant of the other port is revoked too; cause: a refused claim carried no device name; fix: `DeviceManager._claim` sends it; `jupyterlab_device_bridge_extension/manager.py`"

## Serial ports `SERIAL`

The byte path between a tool, the virtual serial device and the port in the browser

- [x] `DEF-SERIAL-2` **Port close discards bytes not yet transmitted** - MAJOR; tool writes, then changes the baud rate or closes at settings other than the profile's: the last bytes may never be sent; fix: `await writer.close()` before `port.close()`, so the output is drained; from the Web Serial specification, not tested with a port; `src/worker.ts`
  - evidence: jest worker.spec.ts 'ACC-SERIAL-5 bytes the port has not transmitted yet are transmitted before a baud change closes the port (DEF-SERIAL-2)' and '... before a detach ...': green in make test (logs/repair-1-make-test-1.log, 158 Jest passed), red with writer.close() removed; Galata 39 passed (logs/repair-1-galata-0.log)
  - repro: jest: simulated port that transmits with a delay and drops unsent bytes when its writable is aborted; write 64 bytes, then serial-configure with another baud rate; fewer than 64 bytes arrive
  - test-tags: UNIT
  - root-cause: 2026-10-12T08:38:03Z @kj reproduced in Jest with a simulated port that transmits 30 ms after it accepts a write and discards at close() what it has not transmitted: closePort of src/worker.ts released the writer lock and called port.close() without closing the writer; 0 of 64 bytes written before a detach were transmitted
  - root-cause: 2026-10-12T06:50:09Z @kj closePort releases the writer lock and calls port.close(); by the Web Serial specification close() aborts the writable, which discards output not yet transmitted; closing the writer first drains it
  - log: 2026-10-12T06:50:09Z @kj added
  - log: 2026-10-12T08:38:05Z @kj closed: fixed: closePort closes the writer before port.close(), so the port transmits what it accepted first; proven with a simulated port, not tested with a board
- [x] `DEF-SERIAL-4` **Port that failed to open reads attached and never opens again** - MAJOR; browser cannot open a granted port: `list` prints `attached ... free` with no error, a tool's bytes reach no board, and no `serial-configure` is sent again until the settings change; `cli.py` `cmd_list`, `manager.py` `_configure`
  - evidence: pytest test_cli.py::test_acc_serial_17_list_ends_the_line_of_a_port_in_error_with_the_browsers_reason and test_manager.py::test_acc_serial_17_a_port_that_is_not_open_is_asked_to_open_again: red before the changes, green in make test (311 passed) on build 0.6.8; Galata 40 passed
  - repro: pytest: tab sends serial-state error; list shows attached without the error; a tool opens and writes; no serial-configure, portState stays error
  - test-tags: UNIT
  - root-cause: 2026-10-12T10:37:37Z @kj cmd_list prints state and not error; _configure returns early when target equals settings, whatever port_state is
  - log: 2026-10-12T10:37:37Z @kj added
  - log: 2026-10-12T11:24:36Z @kj closed: fixed: list ends the line of a serial port with its error; serial-configure is sent again while the tab reports the port not open
- [x] `DEF-SERIAL-5` **Links of a killed server lead to another pty** - MEDIUM; server ended by SIGKILL leaves its links and shim sockets; a new server keeps them; the pty number is taken by another terminal and bytes written to the device path arrive there; `manager.py`, `vserial.py`
  - evidence: pytest test_manager.py -k test_acc_sec_97: 5 tests, 4 red before the change, 5 green in make test (311 passed) on build 0.6.8; 12 one-line changes of the new code each turned a test red
  - repro: start a server, attach a port, kill -9 the server, start a second server on the same device directory: the link and the socket are still there
  - test-tags: UNIT
  - root-cause: 2026-10-12T10:37:37Z @kj links and sockets are removed by an atexit hook only, and nothing at server start removes what an earlier server left
  - log: 2026-10-12T10:37:37Z @kj added
  - log: 2026-10-12T11:24:36Z @kj closed: fixed: the server holds a flock on the device directory and removes the symlinks and shim sockets a killed server left; with the lock refused it removes nothing and logs one warning
- [x] `DEF-SERIAL-10` **Start-up cleanup removes symlinks the bridge did not make** - MEDIUM; server start with the directory lock removes every symlink in the device directory; with `DeviceBridge.device_dir` set to a directory that holds the user's own links, those are removed at each start and nothing is logged; `vserial.py` `remove_left`
  - evidence: pytest test_acc_sec_97_a_server_that_starts_keeps_a_symlink_that_leads_to_no_pty_slave: FileNotFoundError on the earlier vserial.py, green on build 0.6.11; pytest 314 passed
  - repro: device directory with a link to a file and a link to a directory; construct DeviceManager on it; both links are gone
  - test-tags: UNIT
  - root-cause: 2026-10-12T12:33:29Z @kj remove_left tests only that an entry is a symlink; the bridge itself makes links to a pty slave only
  - log: 2026-10-12T12:33:29Z @kj added
  - log: 2026-10-12T12:40:00Z @kj closed: fixed: remove_left removes only symlinks whose target is under /dev/pts/
- [x] `DEF-SERIAL-12` **Baud rate above 4294967295 stops the tab's WebSocket** - MINOR; a claim with defaults.baudRate above 4294967295 raises struct.error in the server; the tab gets no claimed answer, the server stops reading its WebSocket, and its ports stay held by that tab after a page load
  - evidence: validate_change refuses a baud rate above 4294967295 and the schema has the maximum; pytest test_profiles.py and test_manager.py case baudRate 4294967296 and galata panel.spec.ts 'DEF-SERIAL-12' pass (build 0.6.16, logs/review-r6-fix-make-test.log and logs/review-r6-fix-galata.log); 3 pytest tests red with the bound removed
  - repro: fake tab: claim a new serial key with defaults baudRate 4294967296, then send ping: no claimed and no pong
  - test-tags: UNIT
  - root-cause: 2026-10-12T16:23:01Z @kj validate_change takes every whole number above 0; vserial packs the speed into a 32-bit field; struct.error is none of the classes _claim and on_message catch, so the read loop of the socket ends
  - log: 2026-10-12T16:23:01Z @kj added
  - log: 2026-10-12T17:04:16Z @kj closed
- [x] `DEF-SERIAL-20` **Closing the serial terminal leaves miniterm running** - MAJOR; closing the tab of the serial terminal only detaches the lab terminal; miniterm keeps running on the server and keeps the port open; closing the tab must stop miniterm
  - evidence: jest DEF-SERIAL-20 (launch args shutdownOnClose true, red with false) and galata close-tab test pass: session gone, holder null; terminal extension 1.0.12 local build; floor raised at its release; build 0.6.32: Jest 264, pytest 523 passed 1 skipped (logs/final0630-test-2.log), Galata 81 passed (logs/final0630-galata.log)
  - repro: open the serial terminal of a port, close its tab, list the lab terminals: the miniterm terminal still runs
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-16T09:24:21Z @kj basic-terminal:launch shut the terminal session down only when the program ended, never when the tab closed; fixed by its optional argument shutdownOnClose, which the device bridge passes true
  - root-cause: 2026-10-14T17:39:56Z @kj likely cause: basic-terminal:launch opens the terminal through terminal:open and does not shut the session down when the widget closes; the lab setting shutdownOnClose defaults to false
  - log: 2026-10-14T17:39:56Z @kj added
  - log: 2026-10-14T18:26:03Z @kj session 2cdf8020 2026-10-14: seen on hardware: miniterm pid 3919 still held tty-1a86-7523 after its terminal was gone; the agent stopped it with SIGTERM to free the port
  - log: 2026-10-16T06:08:56Z @kj fix decided by the Star Colonel: basic-terminal:launch gets an optional argument shutdownOnClose, default false, that ends the terminal session when its tab closes; the device bridge launches the serial terminal with it true
  - log: 2026-10-16T09:24:22Z @kj closed; reason: evidence names the test, the mutation and the gate run
- [x] `DEF-SERIAL-26` **Forget leaves the serial port open** - MAJOR; after Forget the row stays attached and the next attach fails `The port is already open.`; cause: closePort returns early when `entry.opened` is false, so the browser port stays open; fix: Forget closes and releases the port whatever the state, stops the read loop, clears the row and the server device; `src/worker.ts`
  - evidence: Jest 'DEF-SERIAL-26 forget closes a port the browser still holds open, and a later scan and attach open it and pass bytes' and Galata 'DEF-SERIAL-26 Forget closes the serial port the browser still holds open, and the port attaches and moves bytes again in the same page' passed (logs/verify-followup-jest-named.log, logs/galata-followup.log); make test 1.0.22: Jest 271, Galata 88; red with the early return
  - repro: attach the ESP32-C3 serial port, click Forget while its row shows an open error, reconnect the board and Attach; the row stays attached and open fails with `The port is already open.`
  - test-tags: UNIT, FUNCTIONAL
  - root-cause: 2026-10-17T22:38:12Z @kj closePort returns before `device.close()` when `entry.opened` is false, so a port the browser still holds open is dropped without closing
  - log: 2026-10-17T22:38:12Z @kj added; reason: the body carries the symptom, the cause, the required cleanup and the file
  - log: 2026-10-17T23:35:58Z @kj closed; reason: the evidence names both regression tests and their run logs
- [x] `DEF-SERIAL-30-HOLDER-DEVPTS` **Holder scan names a process of another devpts instance** - MEDIUM; with a process in a sandbox that has its own devpts instance holding a pty of the same number, list, status and terminal name that process as the holder of the device, and terminal refuses the device
  - evidence: pytest test_vserial.py::test_def_serial_30_holder_devpts_a_pty_of_another_instance_is_not_the_holder red without the fix, green with it; a pty in a private devpts instance made with unshare read as /dev/pts/0 and find_holder named it before the fix and the holder of this instance after it; Jest 301, pytest 615, Galata 106 passed
  - repro: pytest jupyterlab_device_bridge_extension/tests/test_vserial.py -k holder_devpts; live: make test while a bubblewrap Galata run holds a same-numbered pty
  - test-tags: UNIT
  - root-cause: 2026-10-30T21:53:11Z @kj find_holder compared the link text of /proc/<pid>/fd, which reads /dev/pts/N for every devpts instance; bubblewrap --dev /dev makes a private instance
  - log: 2026-10-30T21:53:11Z @kj added
  - log: 2026-10-30T22:15:37Z @kj closed

## Preload shim `SHIM`

The LD_PRELOAD library and the server side that takes its events

- [x] `DEF-SHIM-3` **Shim events handled before the tool's open is seen** - MAJOR; tool under `run` with parity other than the profile's: its DTR and RTS calls reach the port before the reopen with its parity; a tool that opens, sets 8E1 and closes unseen leaves even parity for the next tool; `manager.py` `_shim_event`
  - evidence: pytest test_shim.py::test_acc_shim_33_and_34_pyserial_under_the_shim, test_acc_shim_34_the_format_of_a_tool_that_closed_without_a_write_ends_with_that_tool and test_manager.py::test_acc_shim_34_a_frame_format_line_with_no_tool_on_the_device_changes_nothing: red before the change, green in make test (311 passed) on build 0.6.8
  - repro: pytest: tool under the shim opens, sets 8E1, toggles DTR; tab gets serial-signals before the serial-configure with even parity
  - test-tags: UNIT
  - root-cause: 2026-10-12T10:37:37Z @kj the open is found by the 20 ms poll, shim lines arrive earlier; a T line then stores the frame while pty.held is false, and no close clears it
  - log: 2026-10-12T10:37:37Z @kj added
  - log: 2026-10-12T11:24:36Z @kj closed: fixed: at a line of the shim the bridge looks for the tool's open at once; a T line with no tool on the device changes nothing
- [x] `DEF-SHIM-18` **Stop does not end an interactive shell or its tool** - MAJOR; Stop of a device shell: bash stays listed 3 s until SIGKILL; fish ends at once but its foreground tool keeps running, and a fish stopped under 5 s after Start leaves the prompt Press Enter unable to take Enter
  - evidence: stop_run sends SIGHUP; pytest test_acc_shim_157_stop_ends_an_interactive_shell_together_with_its_foreground_tool[bash] and [fish] passed in 456 passed (logs/review2-r1-make-test.log); probe tmp/review/sig_matrix.py: shell and tool gone within 0.05 s
  - related: ACC-SHIM-130
  - repro: start a device shell with bash, then with fish and a foreground tool; press Stop; measure the shell and the tool (probe sig_matrix.py: bash gone after 3.02 s by SIGKILL; fish gone after 0.05 s, tool alive)
  - test-tags: UNIT, FUNCTIONAL
  - root-cause: 2026-10-13T11:42:14Z @kj stop_run sends SIGTERM to the process id of the run; an interactive bash ignores SIGTERM, and fish ends on SIGTERM without ending its foreground job and without restoring the terminal modes; both end with their jobs on SIGHUP
  - log: 2026-10-13T11:42:14Z @kj added
  - log: 2026-10-13T13:22:17Z @kj closed

## Panel, commands and menu `PANEL`

What the user sees and clicks in the lab

- [x] `DEF-PANEL-6` **Baud field steps by 1 and sends each step** - MINOR; arrow keys or the mouse wheel on the focused baud field change 115200 to 115201 and the panel sends it: the port is reopened at that rate; `src/panel.ts` `profileEditor`
  - evidence: jest panel.spec.ts 'ACC-PROF-23 the baud rate field is a text field with the input mode numeric' and Galata panel.spec.ts 'ACC-PROF-23 an arrow key in the baud rate field of the panel changes no baud rate': red before the change (Galata on build 0.6.7: value 115201), green on build 0.6.8
  - repro: galata: open Profile settings, focus the baud field, press ArrowUp; the record's overrides hold baudRate 115201
  - test-tags: UNIT, FUNCTIONAL
  - root-cause: 2026-10-12T10:37:37Z @kj the field is input type=number, whose step is 1, and every change event is sent to the server
  - log: 2026-10-12T10:37:37Z @kj added
  - log: 2026-10-12T11:24:36Z @kj closed: fixed: the baud rate field of the profile editor is a text field with the input mode numeric
- [x] `DEF-PANEL-11` **Six notifications raise no toast** - MEDIUM; six Notification.emit calls (five in src/index.ts, one in src/panel.ts) pass no autoClose; JupyterLab 4.6.4 then lists the notification and displays no toast; the user sees the count of the status bar item rise and no text
  - evidence: all 8 Notification.emit calls pass autoClose false; jest afterEach check and galata toast tests in terminal.spec.ts and panel.spec.ts pass (build 0.6.16, logs/review-r6-fix-make-test.log and logs/review-r6-fix-galata.log); toast tests failed on build 0.6.14 (logs/review-r5-repro-toast.log); jest red with the option removed at each site
  - repro: run command device-bridge:open-terminal with no attached port: the notification count of the status bar is 1 and no .Toastify__toast appears
  - test-tags: UNIT, FUNCTIONAL
  - root-cause: 2026-10-12T16:16:46Z @kj NotificationManager.notify sets autoClose 0 when the caller gives none, and the lab's toast plugin skips a notification with autoClose at or below 0; Jest replaces Notification.emit, so no test saw what the lab displays
  - log: 2026-10-12T16:16:46Z @kj added
  - log: 2026-10-12T17:04:16Z @kj closed
- [x] `DEF-PANEL-14` **Title of the devices section is cut** - MINOR; at the width the lab gives the left sidebar, 250 px, the title of the devices section of the panel, Serial ports and USB devices, ends with an ellipsis; src/panel.ts
  - evidence: title is now Serial and USB devices, 22 characters; Galata on build 0.6.24 (logs/launch-galata-1.log, 70 pass): the test DEF-PANEL-14 finds no section title cut at 250 px; with the old 28-character title it failed, 215 px needed, 210 px there
  - repro: open the Devices panel in a new lab: the header reads SERIAL PORTS AND USB DEV... (1)
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-13T08:27:29Z @kj the title has 28 characters, and the header style (uppercase, 1 px letter spacing) fits about 24 at 250 px
  - log: 2026-10-13T08:27:29Z @kj added
  - log: 2026-10-13T09:42:07Z @kj closed
- [x] `DEF-PANEL-15` **Start fails where the terminal gives no SHELL** - MAJOR; Start types jupyterlab-device run -- "$SHELL"; where the server environment has no SHELL, fish expands it to an empty word and no shell starts; bash starts the shell but the CLI prints no banner
  - evidence: Start runs jupyterlab-device shell, which takes the shell command from the server; Galata on build 0.6.24 (logs/launch-galata-1.log, 70 pass) with SHELL removed from the test server: the test DEF-PANEL-15 passes; seen once with launch-shell.sh: fish started, banner shown, LD_PRELOAD set
  - test-tags: UNIT, FUNCTIONAL
  - related: ACC-CLI-144, ACC-PANEL-147 - the shell subcommand and its launch replace the typed line
  - repro: in a lab whose terminals run fish and whose server has no SHELL: press Start; or env -u SHELL fish -c with that line
  - root-cause: 2026-10-13T08:43:05Z @kj the typed line reads the variable SHELL of the terminal shell; fish does not set it, bash does not export its own value; the test servers inherit SHELL=/bin/bash, so no test saw it
  - log: 2026-10-13T08:43:05Z @kj added
  - log: 2026-10-13T08:43:29Z @kj edited test-tags added "UNIT, FUNCTIONAL"
  - log: 2026-10-13T09:42:07Z @kj closed
- [x] `DEF-PANEL-19` **Refused launch by the terminal server shows [object Object]** - MINOR; when the server of the terminal extension refuses a launch, for example because the folder of the file browser no longer exists, the notification reads The terminal did not start: [object Object]; the user learns that the launch failed, not why
  - evidence: jupyterlab_basic_terminal_extension 1.0.8 (its commit 1b81755, on PyPI) gives the server's code as the error message; pyproject.toml requires >=1.0.8; galata ACC-CLI-162 in 74 passed (logs/sibling108-galata.log) shows The terminal did not start: invalid_cwd
  - related: ACC-PANEL-161
  - repro: node: build ServerConnection.ResponseError with the body {error: invalid_cwd} as the terminal extension does, run the expression of runInTerminal; output: The terminal did not start: [object Object]
  - test-tags: UNIT
  - root-cause: 2026-10-13T13:40:09Z @kj jupyterlab_basic_terminal_extension 1.0.7 src/request.ts:47 throws ResponseError(response, data.message || data); its server bodies hold error and no message, so the body object becomes the message and the text is lost before this plugin gets the rejection
  - log: 2026-10-13T13:40:09Z @kj added
  - log: 2026-10-13T15:02:55Z @kj closed
- [x] `DEF-PANEL-21` **Confirm stop text is black on red** - MEDIUM; the armed button (Confirm stop, Confirm forget) shows black text on the red fill, hard to read
  - evidence: jest DEF-PANEL-21 and galata dark-theme test pass: armed label --jp-ui-inverse-font-color0, rgb(0, 0, 0); red with color1; build 0.6.32: Jest 264, pytest 523 passed 1 skipped (logs/final0630-test-2.log), Galata 81 passed (logs/final0630-galata.log)
  - repro: in the dark theme click Stop of a run row once and read the button label
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-14T18:09:31Z @kj style/base.css .jp-mod-warn.jp-mod-confirm sets color --jp-ui-inverse-font-color1, which is black at 80 percent opacity in the dark theme; --jp-ui-inverse-font-color0 is opaque in both themes (#000 dark, #fff light)
  - root-cause: 2026-10-14T17:39:56Z @kj likely cause: style/base.css .jp-mod-warn.jp-mod-confirm sets color --jp-ui-inverse-font-color1, which is dark in the dark theme, on background --jp-error-color1
  - log: 2026-10-14T17:39:56Z @kj added
  - log: 2026-10-14T18:07:38Z @kj Star Colonel keeps the two-click confirm of Stop and Forget, it is destructive; fix only the label colour: strong contrast on the red fill, same font weight
  - log: 2026-10-14T18:09:18Z @kj Star Colonel: the label of the armed button is drawn at 100 percent opacity, no transparent text colour
  - log: 2026-10-16T09:24:22Z @kj closed; reason: evidence names the test, the mutation and the gate run
- [x] `DEF-PANEL-27` **serial settings dialog is not compact and uniform** - MAJOR; the Serial settings dialog reads as a loose row of mismatched controls, not the compact table approved as variant A; controls differ in width per row (Config 250, baud 344, Data bits 70, action 344 at screen scale) and rows sit far apart; cause under investigation; style/base.css, src/panel.ts
  - evidence: Fixed in 1.0.37: the jp-select-wrapper is the full-width flex item; fixed 42/58 table at 680 px, six 342.56 x 28 px controls, 40 px rows, delta-6 bands, footer wraps under 452 px; Jest 298, pytest 597 passed 1 skipped, auth gate, Galata 100/100; review last round SHIP, empty plan.
  - repro: open the Devices panel and click Settings on an attached serial port
  - test-tags: FUNCTIONAL
  - log: 2026-10-18T14:46:19Z @kj added
  - log: 2026-10-18T16:34:03Z @kj closed: fixed
- [x] `DEF-PANEL-32-DELETE-SILENT` **Delete config on a port without a saved config shows nothing** - MINOR; Delete config in the Settings dialog of a port that uses a system config or Custom closes the dialog and shows no toast: the warning is emitted without autoClose, which the lab only adds to its list
  - evidence: Jest panel.spec.ts 'DEF-PANEL-32 Delete config on a port that uses no saved config raises a warning toast and deletes nothing' passes; emit gets { autoClose: false }; Jest 302 green
  - root-cause: 2026-11-13T17:58:23Z @kj Notification.emit in editSettings of src/panel.ts had no autoClose option; the lab shows a toast only when the option is given
  - repro: open Settings of a port on a system config, press Delete config: the dialog closes, no toast
  - log: 2026-11-13T10:33:22Z @kj added
  - log: 2026-11-13T17:58:23Z @kj closed
- [x] `DEF-PANEL-33-GRANT-ACCENT` **Grant button of the request notification is an accent button** - MINOR; the Grant action of a device request notification is built with displayType accent; the owner's standing rule is the default button, as jupyterlab-notify builds it
  - evidence: displayType line removed from src/index.ts; Jest index.spec.ts asserts actions[0].displayType undefined; Jest 302 green
  - root-cause: 2026-11-13T17:58:23Z @kj the Grant action in src/index.ts set displayType accent
  - repro: jupyterlab-device request serial --reason x: the toast shows a blue Grant button
  - log: 2026-11-13T10:33:22Z @kj added
  - log: 2026-11-13T17:58:23Z @kj closed

## Command line and agent documents `CLI`

The jupyterlab-device command, its help texts, the README and the agent skill

- [x] `DEF-CLI-7` **USB read without data tells the agent to check the lab tab** - MINOR; `usb transfer` on an IN endpoint with no data ends with the hint "check that the lab tab is open, then run the command again"; the tab is open in that case; `cli.py` `HINTS[504]`
  - evidence: pytest test_cli.py::test_acc_cli_85_the_timeout_of_a_usb_command_ends_the_wait and test_acc_cli_85_a_usb_failure_is_one_line_on_stderr assert the new text: red with the old hint, green in make test (311 passed) on build 0.6.8
  - repro: pytest test_cli.py: usb transfer in with --timeout 200 on a silent endpoint; stderr ends with the lab tab hint
  - test-tags: UNIT
  - root-cause: 2026-10-12T10:37:37Z @kj one hint text serves status 504 for two causes: a tab that did not answer and a device that sent nothing
  - log: 2026-10-12T10:37:37Z @kj added
  - log: 2026-10-12T11:24:36Z @kj closed: fixed: the hint of status 504 names both causes, a lab tab that did not answer and a device that sent no data
- [x] `DEF-CLI-8` **Client documented as standard library only** - MINOR; `client.py` and README say the Python client uses the standard library only; importing the package needs jupyter_server, so a program in another Python environment gets ModuleNotFoundError; `client.py:14`, `README.md`
  - evidence: read client.py and the README section Python client on build 0.6.8; the import with traitlets, tornado and jupyter_server blocked still fails at traitlets, as the README now says; test_readme.py and test_agent_skill.py green in make test (311 passed)
  - repro: python with traitlets, tornado and jupyter_server blocked: import jupyterlab_device_bridge_extension.client fails
  - test-tags: MANUAL
  - root-cause: 2026-10-12T10:37:37Z @kj the package __init__ imports the server extension, and the two texts were written before that was checked
  - log: 2026-10-12T10:37:37Z @kj added
  - log: 2026-10-12T11:24:36Z @kj closed: fixed: client.py and the README no longer say standard library only; the README says that importing the package needs jupyter_server
- [x] `DEF-CLI-9` **Agent texts name no step that clears a port error** - MINOR; `list --help`, the agent skill and README say that with `error:` no byte reaches the board, and name no retry; the port opens again at a profile set or a tool open, so an agent that obeys never uploads; `cli.py`, `SKILL.md`, `README.md`
  - evidence: pytest test_acc_serial_17_a_profile_set_asks_the_browser_to_open_a_port_in_error_again green on build 0.6.11; pytest 314, Jest 159, Galata 41 passed
  - repro: port in state error: list shows error: three times with 0 serial-configure; profile <device> monitor sends 1 and list shows no error:
  - test-tags: UNIT
  - root-cause: 2026-10-12T12:33:29Z @kj the three sentences were written for the list suffix before the reopen of a port that is not open made them conditional
  - log: 2026-10-12T12:33:29Z @kj added
  - log: 2026-10-12T12:40:00Z @kj closed: fixed: list help, agent skill and README name the profile set as the retry and no longer say that no byte reaches the board
- [x] `DEF-CLI-13` **run with an empty tool name ends with a traceback** - MINOR; jupyterlab-device run with an empty word as the tool ends with a ValueError traceback of os.execvpe and exit status 1; docs/design.md says a tool that cannot be started gives one message and exit status 127; cli.py cmd_run
  - evidence: test_def_cli_13_run_with_an_empty_tool_name_says_so_and_exits_127 failed with status 1 before the fix and passes after it; cmd_run now catches ValueError beside OSError; make test on build 0.6.21 (logs/runs-make-test.log): 398 pytest tests pass, 1 skipped
  - repro: jupyterlab-device run -- "" in a lab terminal: traceback, exit status 1
  - test-tags: UNIT
  - root-cause: 2026-10-12T20:45:46Z @kj cmd_run catches only OSError around os.execvpe, and an empty first word raises ValueError
  - log: 2026-10-12T20:45:46Z @kj added
  - log: 2026-10-12T20:49:02Z @kj closed
- [x] `DEF-CLI-22` **terminal without a terminal holds the port forever** - MEDIUM; jupyterlab-device terminal started with no terminal on standard input, for example by an agent harness, runs the Textual app forever, holds the device and blocks a later run; release 0.6.29's miniterm exited at once
  - evidence: pytest test_def_cli_22 passes: terminal with stdin not a tty exits 2, prints nothing, names monitor read and write, holder None; red with the check removed (TimeoutError); ACC-CLI-84 unknown device still exits 1; gates on 0.6.37: Jest 264, pytest 525 passed 1 skipped, auth gate (logs/final0630-r5-test.log), lint 0 errors 25 warnings, Galata 82 passed (logs/final0630-r5-galata.log)
  - repro: run jupyterlab-device terminal <device> < /dev/null; it never exits and the device shows it as holder
  - test-tags: UNIT
  - root-cause: 2026-10-16T10:28:16Z @kj cmd_terminal starts the Textual app without checking for a terminal; Textual then waits for input that never comes
  - log: 2026-10-16T10:28:16Z @kj added
  - log: 2026-10-16T11:16:56Z @kj closed; reason: cmd_terminal checks for a terminal on stdin and stderr after the device lookup and the holder check, before the app starts
- [x] `DEF-CLI-24` **The client talks to the first listed Jupyter server, not the lab's own** - MAJOR; In a lab terminal with another Jupyter server listed first, jupyterlab-device reports no device, registers its run there, and jupyterlab-device shell starts that server's shell. On 2026-10-17 port 8899 reported /bin/bash --rcfile, so the device shell was bash.
  - evidence: test_client.py 16 passed incl. ACC-CLI-200; make test pytest 542 passed; live list shows tty-303a-1001 while the 8899 test server is listed
  - repro: Run jupyterlab-device list in a lab terminal while another Jupyter server is listed before the lab: it prints 'no device is attached' although a port is attached.
  - test-tags: UNIT
  - root-cause: 2026-10-17T15:08:41Z @kj DeviceBridgeClient._server_list() takes the first line of jupyter server list --json and ignores JUPYTERHUB_SERVICE_PREFIX and JUPYTERHUB_SERVICE_URL, which name the lab's own server.
  - log: 2026-10-17T15:08:41Z @kj added
  - log: 2026-10-17T15:47:27Z @kj closed: fixed in client._server_list per the notifications extension rule
- [x] `DEF-CLI-31-CLOSED-PIPE` **Closed pipe ends the CLI with a traceback** - MINOR; a command whose stdout reader ends first, as in monitor read --follow piped to grep -m1 or list --json piped to head, ends with a Python BrokenPipeError traceback and status 1; an agent reads 10 traceback lines for a normal pipeline
  - evidence: pytest test_cli.py test_def_cli_31_a_reader_that_ends_first_ends_the_command_with_status_0_and_no_traceback passes: status 0, no Traceback on stderr; pytest 614 green
  - root-cause: 2026-11-13T17:58:24Z @kj main() in cli.py caught UsageError, DeviceBridgeError and KeyboardInterrupt only; BrokenPipeError from print reached the interpreter, and its flush at exit raised again
  - repro: list --json with more than 64 KB of output piped to head -1: stderr holds BrokenPipeError, status 1
  - log: 2026-11-13T10:33:22Z @kj added
  - log: 2026-11-13T17:58:24Z @kj closed
- [x] `DEF-CLI-34-README-BOARDS` **README says no physical board was tested and the board criteria are open** - MINOR; README line 20 says no test used a physical board and the board criteria are open; the tracker holds ACC-BOARD-102, 103 and 186 closed on manual ESP32 and ESP8266 runs and the other 8 rejected, none open
  - evidence: README line 20 now states: automated tests use simulated devices, three criteria closed on manual ESP32, ESP32-C3 and ESP8266 runs, the others rejected; matches pm-tools list --category BOARD (3 closed, 8 rejected)
  - root-cause: 2026-11-13T17:58:24Z @kj README line 20 was written before the manual ESP runs closed ACC-BOARD-102, 103 and 186 and was not updated
  - repro: pm-tools list docs/acc-crit-device-bridge.md --category BOARD against README line 20
  - log: 2026-11-13T10:33:23Z @kj added
  - log: 2026-11-13T17:58:24Z @kj closed
- [x] `DEF-CLI-36-AVR-SIGNATURE` **probe avr cannot read the signature its own command prints** - MEDIUM; probe avr asks avrdude for -U signature:r:-:h, which prints 0x1e,0x95,0x0f; the parser reads only the avrdude 6.3/7.0 status line or a line of six bare hex digits, so with avrdude 8.0 a healthy Uno is reported as 'avrdude read no signature'
  - evidence: _signature returns 1e950f for 0x1e,0x95,0xf and 0x1e,0x95,0x0f; pytest ACC-CLI-211 stubs print the :h form (0x1e,0x95,0xf and 0xde,0xad,0xbe); pytest 614 green at 1.0.87; no avrdude binary was run
  - test-tags: UNIT
  - repro: python -c "from jupyterlab_device_bridge_extension.probe import _signature; print(_signature('0x1e,0x95,0xf'))" prints None
  - root-cause: 2026-11-13T18:37:07Z @kj the fallback regex of _signature in probe.py matches a line of six bare hex digits, a form avrdude never prints; the :h file format is three comma-separated 0x bytes
  - log: 2026-11-13T18:37:07Z @kj added
  - log: 2026-11-13T18:53:25Z @kj edited test-tags added "UNIT"
  - log: 2026-11-13T18:53:26Z @kj closed
- [x] `DEF-CLI-37-STM32-PARITY` **probe stm32 puts 8N1 on the wire** - MEDIUM; probe stm32 and the upload line it prints start stm32flash with -m 8n1 under run --device; the shim passes that format to the port, so the port is reopened without parity and the STM32 bootloader, which needs 8E1, does not answer
  - evidence: probe.py: -m 8n1 removed from _tool_command and _upload_command, help and docs/design.md agree; the shim passing a tool-set 8E1 is pytest ACC-SHIM-34; pytest 614 green at 1.0.87; no STM32 board was used
  - test-tags: UNIT, MANUAL
  - repro: probe stm32 on a port with the STM32 bootloader config: details.command holds -m 8n1
  - root-cause: 2026-11-13T18:37:14Z @kj _tool_command and _upload_command in probe.py add -m 8n1, the plain form for a pty without the shim; under the shim the tool's own format replaces the port's parity
  - log: 2026-11-13T18:37:14Z @kj added
  - log: 2026-11-13T18:53:25Z @kj edited test-tags added "UNIT, MANUAL"
  - log: 2026-11-13T18:53:25Z @kj closed
- [x] `DEF-CLI-38-STALE-PATH` **Instruction file points at the removed passkey extension path** - MINOR; .claude/CLAUDE.md lists /home/lab/workspace/private/jupyterlab/jupyterlab_passkey_extension in its sibling reference designs after that directory was renamed to jupyterlab_vault_extension; every agent that follows the instructions reads a path that does not exist
  - evidence: the sibling reference in .claude/CLAUDE.md now names /home/lab/workspace/private/jupyterlab/jupyterlab_vault_extension; grep finds no jupyterlab_passkey_extension in that file
  - repro: grep jupyterlab_passkey_extension .claude/CLAUDE.md: the sibling reference list names the removed directory
  - test-tags: MANUAL
  - root-cause: 2026-12-03T12:27:53Z @kj the instruction file was written before jupyterlab_passkey_extension was renamed to jupyterlab_vault_extension and was not updated in the rename sweep
  - log: 2026-12-03T12:27:53Z @kj added
  - log: 2026-12-03T12:27:58Z @kj closed
- [x] `DEF-CLI-39-RESIDUAL-REFS` **Instruction chain keeps stale passkey and voice capture references** - MINOR; the instruction chain still named the removed jupyterlab_passkey_extension folder in docs/brief.md and the renamed jupyterlab_voice_capture_extension in both docs/brief.md and .claude/CLAUDE.md after the first sweep; every agent that follows the brief or the instruction file reads a path that does not exist
  - evidence: docs/brief.md:19 now names ../jupyterlab_audio_extension and docs/brief.md:20 ../jupyterlab_vault_extension; .claude/CLAUDE.md:45 now names /home/lab/workspace/private/jupyterlab/jupyterlab_audio_extension and .claude/CLAUDE.md:84 says jupyterlab_vault_extension; grep finds no jupyterlab_passkey_extension, passkey extension or jupyterlab_voice_capture_extension in either file
  - repro: grep jupyterlab_passkey_extension docs/brief.md and grep 'as the passkey extension does' .claude/CLAUDE.md; grep jupyterlab_voice_capture_extension docs/brief.md .claude/CLAUDE.md: all four hits remain after the first sweep
  - test-tags: MANUAL
  - root-cause: 2026-12-03T12:39:28Z @kj the first sweep corrected only the passkey sibling path in .claude/CLAUDE.md and left docs/brief.md and the prose reference unswept; the voice capture rename to jupyterlab_audio_extension was not swept in either file
  - log: 2026-12-03T12:39:28Z @kj added
  - log: 2026-12-03T12:39:30Z @kj closed: fixed: four literal replacements point the remaining sibling references at jupyterlab_audio_extension and jupyterlab_vault_extension

## Continuous integration `CI`

GitHub Actions workflows, and tests that fail only on a runner

- [x] `DEF-CI-16` **Stopped-server test times out on a runner** - MEDIUM; the pytest test of ACC-SERIAL-3 waits 30 s for its Jupyter server to end after SIGTERM; on a GitHub runner the server did not end in that time, once, and the Build workflow of commit ec53401 failed
  - evidence: GitHub Actions run 38382480138 (Build) of commit 1ece3d6: job build success, pytest step passed with JUPYTER_NO_CONFIG=1 in the test server; local: server ended 0.19 s after SIGTERM against 40.67 s with a 40 s stand-in julia
  - repro: put a program julia that sleeps 40 s on PATH and run the test: the server ends 40 s after SIGTERM
  - test-tags: UNIT
  - root-cause: 2026-10-13T10:12:16Z @kj the test server loaded every extension of the environment; jupyter_lsp looks for language servers in a thread at start, with julia and Rscript calls that have no timeout, and Python ends only after that thread
  - log: 2026-10-13T10:12:16Z @kj added
  - log: 2026-10-13T10:30:23Z @kj closed
- [x] `DEF-CI-17` **Release check fails at the trial upload** - MEDIUM; the Check Release workflow of commit ec53401 failed in the step publish-assets: the trial upload of the wheel to the pypiserver inside the runner was answered with 400 Bad Request
  - evidence: GitHub Actions run 38382480038 (Check Release) of commit 1ece3d6: success with steps_to_skip publish-assets; local: pypiserver 2.3.2 refused the 0.6.24 wheel with MultipartError Memory limit reached
  - repro: start pypiserver 2.3.2 on localhost and upload the wheel with twine: MultipartError: Memory limit reached
  - test-tags: CI
  - root-cause: 2026-10-13T10:12:16Z @kj pypiserver keeps at most 102400 bytes of one upload in memory; the README is the long description of the wheel, 48875 characters; with the wheel of 0.6.24 the largest description that passes has 46516
  - log: 2026-10-13T10:12:16Z @kj added
  - log: 2026-10-13T10:30:23Z @kj closed
  - log: 2026-10-31T16:43:18Z @kj steps_to_skip publish-assets removed from check-release.yml: the before-publish-assets hook in pyproject.toml raises MEMFILE_MAX of pypiserver, so the trial upload runs again
- [x] `DEF-CI-23` **Three pytest tests fail on the GitHub runner** - MEDIUM; the Build workflow of commit d5e79cf failed: test_acc_shim_176 and test_acc_shim_181 raised KeyError CONDA_EXE, test_acc_term_166 saw the hex line of the first RX message without its 0a
  - evidence: GitHub Actions of commit 2b44f38: Build 38899679456 success (build with pytest, test_isolated, Integration tests, Check Links), Check Release 38899679435 success; local: test_acc_term_166 fails at an 80-column screen with the old view helper and passes with the new one
  - test-tags: CI
  - repro: run the environment tests with CONDA_EXE unset; split the RX message of test_acc_term_166 across two reads more than 50 ms apart
  - root-cause: 2026-10-16T12:19:09Z @kj the hex line of test_acc_term_166 is 81 columns; on the runner the RichLog wrapped it at its min_width of 78, the 0a went to a continuation line, and the view helper of the tests skipped every line without a time stamp; reproduced at an 80-column screen. The environment tests deleted CONDA_EXE, which the runner never sets
  - root-cause: 2026-10-16T12:08:43Z @kj the tests assumed this workstation: monkeypatch.delenv raised because the runner sets no CONDA_EXE, and test_acc_term_166 compared RX lines one to one although the pty may hand one message over in more than one read; a read timeout ends the line at the \r and the \n becomes its own line
  - log: 2026-10-16T12:08:43Z @kj added
  - log: 2026-10-16T12:08:52Z @kj edited test-tags added "CI"
  - log: 2026-10-16T12:19:09Z @kj root-cause overridden; reason: the first record named a split read as the cause; the second CI run and a local 80-column run showed the wrapped line
  - log: 2026-10-16T12:33:42Z @kj closed

## USB devices `USB`

USB descriptors and the operations on a USB device

- [x] `DEF-USB-25` **USB text has the string descriptor's trailing NUL** - MINOR; the panel and usb describe show a replacement glyph after the manufacturer and product names, for example Espressif� USB JTAG/serial debug unit�; Chrome returns the USB string descriptors with a trailing NUL
  - evidence: Jest worker DEF-USB-25 passed; Galata 85 passed incl. DEF-USB-25 panel test at tests/panel.spec.ts:455 showing 'Espressif USB JTAG/serial debug unit' with no NUL
  - repro: attach an ESP32-C3 USB JTAG/serial device and open the Devices panel; both names end with a box glyph
  - test-tags: UNIT, FUNCTIONAL
  - root-cause: 2026-10-17T16:24:58Z @kj navigator.usb productName, manufacturerName and serialNumber carry the NUL terminator of the USB string descriptor; the worker copies them unchanged into the claim info and the descriptor reply
  - log: 2026-10-17T16:24:58Z @kj added
  - log: 2026-10-17T16:41:34Z @kj edited test-tags "UNIT" -> "UNIT, FUNCTIONAL"
  - log: 2026-10-17T16:49:30Z @kj closed
- [x] `DEF-USB-35-SERIAL-NUL` **request usb is denied for a granted device whose serial number ends with NUL** - MEDIUM; a USB device granted through a request notification is answered 'The browser does not list the granted device' when Chrome returns its serial number with a trailing NUL; request usb exits 1 although the user granted
  - evidence: Jest worker.spec.ts case 'a request whose serial number ends with NUL, as Chrome returns it, is answered with the name of the granted device' fails without the change (NotFoundError) and passes with it; Jest 303 green at 1.0.87
  - test-tags: UNIT
  - repro: Jest worker.spec.ts: rescan request whose serialNumber ends with NUL for the granted simulated device
  - root-cause: 2026-11-13T18:37:07Z @kj answerRequest in src/worker.ts compares the stored serial number, which addUsb strips with descriptorText, with the request's serial number as model.ts sends it, NUL included
  - log: 2026-11-13T18:37:07Z @kj added
  - log: 2026-11-13T18:53:25Z @kj edited test-tags added "UNIT"
  - log: 2026-11-13T18:53:25Z @kj closed
  - log: 2026-11-13T18:53:34Z @kj edited evidence "Jest worker.spec.ts 'ACC-USB-48 DEF-USB-35 a request whose serial number ends with NUL' fails without the change (NotFoundError) and passes with it; Jest 303 green at 1.0.87" -> "Jest worker.spec.ts case 'a request whose serial number ends with NUL, as Chrome returns it, is answered with the name of the granted device' fails without the change (NotFoundError) and passes with it; Jest 303 green at 1.0.87"

## Serial terminal `TERM`

The terminal app of jupyterlab-device terminal: its keys, its selection and its clipboard

- [x] `DEF-TERM-28-KEYS` **Serial terminal carries board-specific action keys** - MAJOR; the serial terminal binds F2 DTR, F3 RTS, F4 break, F6 pulse-dtr, F7 pulse-rts, F8 esp-bootloader and F10 touch-1200 and its keys help lists them; a serial terminal must not carry board-specific actions; cause: the terminal was built with the bridge's board controls; fix: remove the bindings, key help rows and methods from the terminal; the bridge API and CLI keep the actions; `jupyterlab_device_bridge_extension/terminal_app.py`
  - evidence: board bindings, KEY_HELP rows and action_line/action_brk/_break/action_run removed from terminal_app.py; pytest test_acc_term_240_keys_the_terminal_binds_no_board_action_key passed and red with an F2 binding restored; make test 595 passed, 1 skipped
  - overrides: ACC-TERM-169
  - repro: jupyterlab-device terminal on an attached port, press F8: esp-bootloader runs and the key help lists the board actions
  - test-tags: UNIT, FUNCTIONAL
  - log: 2026-10-19T14:43:50Z @kj added; reason: the user pressed F8, saw esp-bootloader run and reported the terminal is only supposed to be a serial terminal
  - log: 2026-10-19T15:14:08Z @kj closed
- [x] `DEF-TERM-29-PAUSE-TRIM` **Paused traffic view moves once it holds KEEP_LINES lines** - MAJOR; with #traffic at KEEP_LINES (5000) lines, a view paused with Ctrl+P moves one line for each arriving line, so scrolling back or selecting on a port that keeps sending fails; jupyterlab_device_bridge_extension/terminal_app.py SerialTerminal._add, SerialTerminal.action_pause
  - evidence: pytest test_terminal_app.py::test_acc_term_166_a_paused_view_holds_its_place_past_keep_lines red without the fix (top line 'line 000' became 'line 010'; without the resume _redraw view ended at line 059), green with it; make test 611 passed, 1 skipped; Galata 105 passed
  - related: ACC-TERM-244-PASTE
  - related: ACC-TERM-166
  - repro: pytest jupyterlab_device_bridge_extension/tests/test_terminal_app.py::test_acc_term_166_a_paused_view_holds_its_place_past_keep_lines: KEEP_LINES 60, fill, Ctrl+P, PgUp, 10 more lines: top line moves
  - test-tags: UNIT
  - root-cause: 2026-10-19T23:25:31Z @kj RichLog.write trims the oldest strips past max_lines and leaves scroll_y (Textual 8.2.8 _rich_log.py:262-265), and action_pause only clears auto_scroll
  - log: 2026-10-19T23:25:31Z @kj added
  - log: 2026-10-19T23:41:55Z @kj closed

