export const meta = {
  name: 'develop-first-version',
  description: 'Build the first version of jupyterlab_device_bridge_extension to docs/design.md and the filed acceptance criteria',
  whenToUse: 'Run or resume the build of the device bridge: server, worker, CLI, user interface, Galata suite, documents, independent verification',
  phases: [
    { title: 'Core', detail: 'server extension and browser worker, two tracks in parallel' },
    { title: 'Surface', detail: 'CLI with client and shim after the server; user interface after the worker' },
    { title: 'Integrate', detail: 'make install, the real parts meet, Galata suite on simulated devices' },
    { title: 'Documents', detail: 'README, README tests, project context' },
    { title: 'Verify', detail: 'independent gate run, mutation checks, criteria closed with evidence; repair rounds' },
  ],
}

// Every executor is the user-level agent type with an explicit tool list (Read, Write, Edit,
// Glob, Grep, Bash): no MCP tools, no Skill tool. Its definition names another model, so the
// model is set here to the one the session runs on.
const EXECUTOR = { agentType: 'senior-backend-engineer', model: 'opus' }

const ROOT = '/home/lab/workspace/private/jupyterlab/jupyterlab_device_bridge_extension'
const SIBLINGS = '/home/lab/workspace/private/jupyterlab'
const SKILL = '/home/lab/.claude/skills/jupyterlab-extension'

const REPORT = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['done', 'partial', 'blocked'] },
    summary: { type: 'string', description: 'What is built and what is not, in at most 12 lines' },
    tests: {
      type: 'object',
      properties: {
        command: { type: 'string' },
        passed: { type: 'integer' },
        failed: { type: 'integer' },
        note: { type: 'string' },
      },
      required: ['command', 'passed', 'failed'],
    },
    criteria: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          state: { type: 'string', enum: ['proven', 'built-not-tested-here', 'not-done'] },
          test: { type: 'string', description: 'file and title of the test that proves it, or why there is none' },
        },
        required: ['id', 'state'],
      },
    },
    deviations: { type: 'array', items: { type: 'string' }, description: 'Each place where the code differs from docs/design.md, and why' },
    needs: { type: 'array', items: { type: 'string' }, description: 'What another part must do or change for this part to work' },
    filesWritten: { type: 'array', items: { type: 'string' } },
  },
  required: ['status', 'summary', 'tests', 'criteria', 'deviations', 'needs'],
}

const VERDICT = {
  type: 'object',
  properties: {
    gates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          command: { type: 'string' },
          passed: { type: 'boolean' },
          detail: { type: 'string' },
        },
        required: ['name', 'passed', 'detail'],
      },
    },
    closed: { type: 'array', items: { type: 'string' }, description: 'criterion ids closed with evidence in this round' },
    stillOpen: { type: 'array', items: { type: 'string' }, description: 'criterion ids open after this round, BOARD ones included' },
    failures: {
      type: 'array',
      description: 'Everything that keeps a non-BOARD criterion open or a gate red',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'criterion id, or the gate name' },
          problem: { type: 'string' },
          evidence: { type: 'string', description: 'command and the lines of its output that show the problem' },
        },
        required: ['id', 'problem'],
      },
    },
    mutationChecks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          mutation: { type: 'string' },
          testWentRed: { type: 'boolean' },
        },
        required: ['id', 'mutation', 'testWentRed'],
      },
    },
    defects: { type: 'array', items: { type: 'string' }, description: 'defect ids filed or closed in this round' },
    summary: { type: 'string' },
  },
  required: ['gates', 'closed', 'stillOpen', 'failures', 'mutationChecks', 'summary'],
}

const head = (title, label) => `Working directory: ${ROOT}

Read \`.claude/agents/device-bridge-engineer.md\` first and follow it as your operating rules for this whole assignment; where it differs from your default habits, it wins. One of them matters more than the rest: the worker source in \`src/worker.ts\` is one self-contained function, and a file is as long as its one responsibility needs. Then read \`docs/design.md\` in full.

This run may be a resumed one. Look at what is on disk before you write anything, keep what is done and green, and continue from there. Files of your part may exist from a run that was stopped half way: finish them, do not start again.

Where this build comes from: the user ordered it earlier in this session ("execute development as dynamic workflow; use /graphify") and set the goal that every acceptance criterion is met; \`.claude/JOURNAL.md\` entries 3 and 4 record both. A later message of the user about one detail of the build, such as the serial terminal, is already worked into \`docs/design.md\` and into this assignment.

When you finish, write your report as markdown to \`logs/dev-workflow/${label}.md\` (create the directory) and return the same facts in the structured output.

# Assignment: ${title}
`

const carry = (name, report) =>
  report
    ? `\n# Report of the part you build on (${name})\n\n\`\`\`json\n${JSON.stringify(report, null, 1)}\n\`\`\`\nIts \`deviations\` are the truth about that part where they differ from docs/design.md. Its \`needs\` may name work for you.\n`
    : `\n# Note\n\nThe part you build on (${name}) returned no report. Read its code on disk and build on what is there.\n`

// ---------------------------------------------------------------------------------- Core

const SERVER = head('the server extension', 'server') + `
Build the Jupyter server side of docs/design.md: the device manager, the virtual serial devices, the monitor buffers, the profiles, the USB relay, the shim sockets, the WebSocket and the REST API.

## Files you own

- \`jupyterlab_device_bridge_extension/__init__.py\`, \`manager.py\`, \`vserial.py\`, \`monitor.py\`, \`profiles.py\`, \`usb.py\`, \`shim.py\` (the socket side only), \`routes.py\`
- \`jupyterlab_device_bridge_extension/tests/fake_tab.py\`, \`test_vserial.py\`, \`test_monitor.py\`, \`test_profiles.py\`, \`test_manager.py\`, \`test_routes.py\`, \`test_usb.py\`
- \`conftest.py\` at the repository root
- Delete the template's \`hello\` route and its test; nothing may depend on them

## What to build

- \`__init__.py\`: the traitlets class \`DeviceBridge\` (\`device_dir\`, \`monitor_bytes\`), one \`DeviceManager\` stored in \`web_app.settings\`, handlers registered, ptys and sockets released when the server stops
- Everything under "Device directory", "Ownership", "WebSocket protocol", "Virtual serial device", "Profiles", "Monitor", "Device requests", "REST API" in docs/design.md, and the server half of "Preload shim" (the Unix socket per pty, its three line types, the \`ok\` answer after the tab's ack or 1 s)
- \`tests/fake_tab.py\`: a reusable test double of the browser tab that connects to the test server's WebSocket and speaks the tab side of the protocol: \`hello\`, \`claim\` of a serial key and of a USB key, an echo port, a record of every \`serial-configure\`, \`serial-signals\`, \`serial-action\` and \`serial-write\` it got, an \`ack\` for each command, and a USB device with descriptors, a control endpoint that answers \`GET_DESCRIPTOR\`, a bulk loopback endpoint, an error it can be told to answer with (name and message) and a stall. The CLI engineer builds every CLI and client test on it, so give it a small documented interface

## Traps you must handle

- A fresh pty echoes and translates; set it raw at creation and after every tool close, or port data loops back to the port
- The master reports \`POLLHUP\` only after a slave was opened and closed once; open and close the slave yourself at creation. Prove the open and close detection with a child process in a test, do not assume it
- Never leave the master registered for reading while no tool holds the slave: a hung-up descriptor makes the event loop spin
- Read the master's termios before you forward a chunk, so a baud change travels ahead of the bytes written after it
- Bytes from the port go to the tool only while a tool holds the device, and to the monitor buffer always
- The server runs on one asyncio event loop. A test that makes a blocking call to the test server from the test coroutine deadlocks; drive tools and blocking clients from a child process or a thread
- Validate every device name against the pattern before it reaches a path
- Every HTTP verb method carries \`@tornado.web.authenticated\`, the WebSocket \`get\` carries \`@ws_authenticated\`; the gate is \`PYTHONPATH=$PWD python .github/scripts/check_auth.py\`
- The serial terminal (pyserial's miniterm, see "Serial terminal" in the design) is an ordinary tool on the virtual device and needs nothing of its own from the server: it is a holder like any other. \`jupyterlab_device_bridge_extension/client.py\`, \`cli.py\`, \`pyusb_backend.py\` and \`shim_build.py\` already exist from a stopped run and belong to the CLI engineer; leave them as they are

## Criteria you prove with pytest

ACC-SERIAL-3 to 13, 16 (server half), 20, 21. ACC-PROF-22, 26 (server half), 30 (server half), 32. ACC-MON-40, 44, and the buffer behaviour behind 39, 41, 42, 43. ACC-USB-51, 52, 54, 55 (relay halves), 63 (server half). ACC-SEC-91, 92, 94, 95, 96, 97. Test the shim socket lines with a plain socket client.

## References to read first

- \`${SIBLINGS}/jupyterlab_voice_capture_extension/jupyterlab_voice_capture_extension/routes.py\` and \`__init__.py\`: an authenticated WebSocket handler and traitlets configuration
- \`${SIBLINGS}/jupyterlab_voice_capture_extension/conftest.py\` and its \`tests/\` for the pytest-jupyter fixtures (\`jp_fetch\`, \`jp_ws_fetch\`, \`jp_serverapp\`)

## Test commands

\`python -m pytest jupyterlab_device_bridge_extension -q\` and \`PYTHONPATH=$PWD python .github/scripts/check_auth.py\`. Both green before you report.
`

const WORKER = head('the browser worker and its model', 'worker') + `
Build the browser side that moves bytes: the wire types, the dedicated worker, and the model the user interface will use.

## Files you own

- \`src/protocol.ts\`, \`src/worker.ts\`, \`src/model.ts\`, \`src/request.ts\`
- \`src/__tests__/sim.ts\`, \`src/__tests__/worker.spec.ts\`, \`src/__tests__/model.spec.ts\`
- Do not touch \`src/index.ts\`, \`package.json\` or \`tsconfig.json\`. The types \`@types/w3c-web-serial\` and \`@types/w3c-web-usb\` are installed and listed in \`tsconfig.json\`

## What to build

- \`src/protocol.ts\`: the TypeScript types of every WebSocket message, device record, profile and setting in docs/design.md, and the types of the messages between the page and the worker (you define those; document each in one line)
- \`src/worker.ts\`: \`workerMain(scope)\`, one self-contained function that takes the worker global scope (or a simulated one) and implements "Serial port in the worker", "USB device in the worker", the tab side of "Ownership" and of "WebSocket protocol" (binary frames, claims, acks, ping every 2 s, counters once a second, reconnect of the WebSocket with backoff and a fresh claim of every granted device after it). It may reference nothing outside itself: no import, no module-level helper, no constant from the file. Beside it \`createWorker()\`, which starts a dedicated worker from a Blob URL of that function's text
- The worker never asks for a grant. It uses only \`navigator.serial.getPorts()\`, \`navigator.usb.getDevices()\` and the \`connect\` and \`disconnect\` events. After the page reports a new grant it rescans
- \`src/model.ts\`: \`DeviceBridgeModel\`, the one object the user interface talks to. It starts the worker, gives it the WebSocket URL built from the lab's server settings (token appended when there is one), and exposes: which interfaces the browser has, the device table from the server, this tab's id, the pending device requests, the round trip in ms, a signal for each of those, and the methods \`connectSerial()\`, \`connectUsb(filters?)\` (these two call the browser's grant dialog in the page and then tell the worker to rescan), \`attach(name)\`, \`detach(name)\`, \`forget(name)\`, \`setProfile(name, change)\` (the REST call) and \`grantRequest(id)\`. A grant call the browser refuses for lack of a user gesture (\`SecurityError\`) and a dialog the user cancels (\`NotFoundError\`) reject with errors the user interface can tell apart
- \`src/__tests__/sim.ts\`: simulated \`navigator.serial\` (ports that echo, record every \`open\` with its options, every \`setSignals\`, every \`close\`, can refuse to open with a given error, can be unplugged), simulated \`navigator.usb\` (a device with descriptors, a control endpoint, a bulk loopback, an interrupt endpoint, a stall, an error on demand, unplug), a simulated WebSocket with a scriptable server end, and a simulated worker scope

## Traps you must handle

- One promise chain per port: a write issued after a reconfigure must reach the port after the reopen
- Releasing the reader and writer locks before \`close()\`; a read loop that ends cleanly on cancel
- WebUSB has no timeout: keep a pending \`transferIn\` per device and endpoint and give its result to the next \`transferIn\` on that endpoint
- Jest runs \`workerMain\` directly with the simulated scope; the Blob is only for the browser. Jest runs with coverage, which rewrites function bodies, so do not test the Blob text in Jest
- Fake timers for the waits inside actions, so the tests assert the order of signal calls without real delays

## Criteria you prove with Jest

ACC-SERIAL-10, 16 (worker half), 17 (worker half). ACC-PROF-25, 26, 27, 28, 29, 30 (worker half). ACC-USB-52, 53, 54, 55, 56, 57, 62, 63 (worker half). ACC-SEC-93 (worker half: a port that \`getPorts()\` does not list is never opened).

## References to read first

- \`${SIBLINGS}/jupyterlab_voice_capture_extension/src/voice-capture.ts\`: a model with a WebSocket, reconnect and signals; \`src/worklet.ts\`: code shipped through a Blob URL; \`src/__tests__/voice-capture.spec.ts\`: how that model is tested in Jest
- \`${SIBLINGS}/jupyterlab_voice_capture_extension/src/request.ts\`: how the WebSocket URL is built from the server settings

## Test commands

\`export PATH="$PWD/.nodeenv/bin:$PATH"\`, then \`jlpm jest src/__tests__/worker.spec.ts src/__tests__/model.spec.ts\`, \`jlpm tsc --noEmit\`, \`jlpm eslint:check\` and \`jlpm prettier:check\`. The template's \`src/index.ts\` still calls the old \`hello\` route; leave it, the user interface engineer replaces it. All green on your files before you report.
`

// ------------------------------------------------------------------------------- Surface

const cli = serverReport => head('the CLI, the Python client, the pyusb backend, the shim and the agent skill', 'cli') + `
Build everything a container program uses to reach the bridge.

## Files you own

- \`jupyterlab_device_bridge_extension/client.py\`, \`cli.py\`, \`pyusb_backend.py\`, \`shim_build.py\`, \`shim/devshim.c\`
- \`jupyterlab_device_bridge_extension/tests/test_client.py\`, \`test_cli.py\`, \`test_shim.py\`, \`test_pyusb_backend.py\`, \`test_agent_skill.py\`
- \`.agents/skills/jupyterlab-device-bridge-extension/SKILL.md\`
- \`pyproject.toml\`: the \`[project.scripts]\` entry \`jupyterlab-device\` and the \`shared-data\` line that ships the skill. Change nothing else there; \`pyserial\` (runtime) and \`pyusb\` (test extra) are already listed and installed

## What to build

- Everything under "CLI jupyterlab-device", "Serial terminal", "Python client and pyusb backend" and the tool half of "Preload shim" in docs/design.md
- The serial terminal is a ready program and nothing else: \`jupyterlab-device terminal\` ends in \`os.execv\` of \`python -m serial.tools.miniterm\`. Write no terminal emulator, no key handling and no screen code. Check miniterm's own options with \`python -m serial.tools.miniterm --help\` before you choose the arguments
- Server discovery and authentication: \`_server_list\` returns the \`jupyter server list --json\` record whose pid is on this process's parent chain or whose base URL matches \`JUPYTERHUB_SERVICE_PREFIX\`; \`_base_url\` builds its loopback address; \`_token\` takes the hub token first, then the listed token, then \`JUPYTER_TOKEN\`; the loopback opener sends without proxies. Standard library only; \`pyusb\` is imported only inside \`pyusb_backend.py\`
- \`--help\` and the agent skill as the section "Agent Skill for a Shipped CLI" of \`${SKILL}/SKILL.md\` prescribes; the reference is \`${SIBLINGS}/jupyterlab_notifications_extension/.agents/skills/\`, its \`pyproject.toml\` and its \`tests/test_agent_skill.py\`
- \`shim/devshim.c\` and \`shim_build.py\`: the library, built on first use with the system C compiler into \`~/.cache/jupyterlab-device-bridge/\`, reused after; no compiler gives the message the design names
- \`pyusb_backend.py\`: \`get_backend()\` and \`install()\`. pyusb is installed. pyOCD is not, and you may not install it; write \`install()\` from what the design says and state in your report that it was not run against pyOCD

## Traps you must handle

- The test server runs on the test's event loop. A blocking HTTP call from the test coroutine deadlocks it. Run the CLI and the blocking client in a child process (\`python -m jupyterlab_device_bridge_extension.cli\`) or a thread, and await it
- A test must never reach the workstation's own lab: give the client the test server's address and token directly, and make sure no test falls back to \`jupyter server list\` or to the hub token in the environment
- \`FORCE_COLOR=1\` makes Python 3.14 argparse colour its help; a test that reads help text sets \`PYTHON_COLORS=0\`
- glibc's \`tcsetattr\` does not go through the \`ioctl\` symbol, so the shim replaces \`tcsetattr\` and \`tcgetattr\` as well as \`ioctl\`; \`ioctl\` is variadic
- The entry point test and the test that compares the skill with its installed copy pass only after the next \`make install\`, which the integration engineer runs. Write them, run them, and report them as waiting for the install if they fail for that reason alone

## Criteria you prove with pytest

ACC-PROF-24. ACC-SHIM-33, 34, 35, 36, 37, 38 (with the real compiled shim and a small Python tool). ACC-MON-39, 41, 42, 43. ACC-USB-50, 58, 59, 60, 61. ACC-TERM-108, 109, 110. ACC-CLI-80, 81, 82, 83, 84, 85, 86.

## Test command

\`python -m pytest jupyterlab_device_bridge_extension -q\` (the whole Python tier, the server's tests included) and \`PYTHONPATH=$PWD python .github/scripts/check_auth.py\`. Green before you report, except tests waiting for the install.
` + carry('server', serverReport)

const ui = workerReport => head('the user interface in the lab', 'ui') + `
Build what the user sees and clicks: the plugin, the commands, the optional Devices menu, the panel, the status bar item and the command that opens the serial terminal.

## Files you own

- \`src/index.ts\`, \`src/panel.ts\`, \`src/status.ts\`, \`src/icons.ts\`
- \`style/base.css\`, \`style/index.css\`, \`style/index.js\`, \`schema/plugin.json\`
- \`src/__tests__/index.spec.ts\`, \`panel.spec.ts\`; delete the template's \`src/__tests__/jupyterlab_device_bridge_extension.spec.ts\`
- Do not change \`src/worker.ts\`, \`src/model.ts\` or \`src/protocol.ts\`; list what you need from them under \`needs\`
- \`package.json\` already lists every dependency you may use: \`@jupyterlab/application\`, \`apputils\`, \`coreutils\`, \`mainmenu\`, \`services\`, \`settingregistry\`, \`statusbar\`, \`ui-components\`, \`@lumino/coreutils\`, \`disposable\`, \`messaging\`, \`signaling\`, \`widgets\`. Do not add one; name it under \`needs\`

## What to build

- Everything under "Frontend" in docs/design.md, on top of \`DeviceBridgeModel\`
- Keep this exact activation line in \`src/index.ts\`: \`console.log('JupyterLab extension jupyterlab_device_bridge_extension is activated!');\`
- The plugin takes \`ICommandPalette\`, \`IMainMenu\`, \`IStatusBar\`, \`ISettingRegistry\` and \`ILayoutRestorer\` as optional services and works without each
- The Devices menu follows the setting \`showMenu\` live: added when it becomes true, removed when it becomes false
- The status bar item exists only while at least one device is attached (\`isActive\` with \`activeStateChanged\`)
- The panel in the left sidebar: the rows, the two add buttons, per row detach and forget (a device another tab owns has neither and reads "held by another tab"; a detached device this tab has a grant for offers Attach), the profile editor of a serial row (profile id, baud rate, data bits, parity, stop bits, action on open), the pending requests with Grant, the round trip, the message for absent interfaces, and on a serial row a button that opens the serial terminal for that port
- A device request also raises a lab notification with a Grant action, so the user sees it with the panel closed
- The serial terminal is not a widget of this extension: read "Serial terminal" in docs/design.md. \`device-bridge:open-terminal\` picks the port (the given name, the only attached port, or a choice when several are attached), runs the lab's own \`terminal:create-new\` command and types \`jupyterlab-device terminal <name>\` into that terminal: the command returns the terminal widget, and its session takes \`send({ type: 'stdin', content: [line + '\\r'] })\` once it is connected. With no attached port it shows a message and opens nothing. Where \`app.serviceManager.terminals.isAvailable()\` is false it shows the command line for the user to run. Write no terminal emulator and add no terminal dependency
- Functional tests drive this through the DOM. Give every element a test reads or clicks a stable hook and list them in one comment block at the top of \`src/panel.ts\`: the panel root, each row by device name, each field of a row, each button, the round trip field, the absent-interfaces message, the request rows, the status item

## Look and wording

- Read \`${SKILL}/design-language.md\` and copy structure and tokens from \`${SIBLINGS}/jupyterlab_share_files_extension/style/base.css\`: panel header, rows, icon buttons, section headers
- Class names \`jp-DeviceBridgePanel-…\`, state classes \`jp-mod-…\`. JupyterLab CSS variables only: no hex, rgb or hsl colour anywhere in the stylesheet
- Forget removes a grant: use the two-step confirm of the design language, not a second dialog
- Labels say what happens in plain words. Errors carry the browser's own reason text

## Criteria

Prove with Jest: ACC-PANEL-72, 73. ACC-TERM-79, 111. ACC-SEC-93 (the page half: the grant dialogs are called only by the connect handlers and the grant button).
Build, to be proven by the functional tests of the next phase: ACC-SERIAL-1, 2, 15, 17, 18, 19. ACC-PROF-23. ACC-USB-45 to 49. ACC-PANEL-64 to 71. ACC-TERM-74, 75.

## References to read first

- \`${SIBLINGS}/jupyterlab_share_files_extension/src/widget.ts\` and \`src/index.ts\`: a sidebar panel built from DOM nodes in a Lumino widget, its registration and restoration
- \`${SIBLINGS}/jupyterlab_voice_capture_extension/src/status.ts\` and \`src/index.ts\`: a status bar item driven by a model

## Test commands

\`export PATH="$PWD/.nodeenv/bin:$PATH"\`, then \`jlpm jest\`, \`jlpm tsc --noEmit\`, \`jlpm eslint:check\`, \`jlpm stylelint:check\`, \`jlpm prettier:check\`. All green before you report.
` + carry('worker and model', workerReport)

// ----------------------------------------------------------------------------- Integrate

const integrate = reports => head('integration and the functional tests', 'integrate') + `
The four parts were built separately against one document. Make them meet in a real lab, then prove the whole path with Playwright/Galata tests against simulated devices.

## First, a safety copy

Nothing is committed. Before any change run:
\`mkdir -p tmp/snapshots && tar czf tmp/snapshots/before-integrate.tgz --exclude=./node_modules --exclude=./.nodeenv --exclude=./tmp --exclude=./dist --exclude=./lib --exclude=./.git --exclude=./ui-tests/node_modules .\`

## What you may run

You alone run the build: \`make install\` (it raises the patch version every time; that is by design), and in \`ui-tests/\`: \`jlpm install\`, \`jlpm playwright install chromium\`, \`jlpm playwright test\`. Put the project node first: \`export PATH="$PWD/.nodeenv/bin:$PATH"\`. Redirect long output to \`logs/<name>.log\` and print the exit status; never pipe a test run into \`tee\`. Port 8888 is the workstation's own lab: run the suite with \`JUPYTER_TEST_PORT=8895\`.

## Files you own

- \`ui-tests/**\`
- Any product file, for a change that makes the real parts meet or fixes a defect a functional test shows. Before you change code another engineer wrote, run \`GRAPHIFY_OUT=tmp/graphify-out graphify update .\` and \`GRAPHIFY_OUT=tmp/graphify-out graphify affected "<symbol>"\`, keep the change inside what that lists, and rerun that part's own tests after it
- \`docs/design.md\`: when a fix changes a message, a field, a route or a name, change the line of the design that states it, so the document stays true. List every such change under \`deviations\`

## Order of work

1. Read every report below, the \`deviations\` and \`needs\` above all, and resolve each one in code
2. \`make test\` green (Jest, pytest, the authentication gate), then \`make install\`; \`jupyter labextension list\` and \`jupyter server extension list\` both show the extension OK
3. Read \`${SKILL}/references/galata-testing.md\` in full before you write a test. Its recipes are requirements here: the port through \`JUPYTER_TEST_PORT\` (already wired), a private settings folder (already wired), \`reuseExistingServer: false\`, one worker, a private \`JUPYTER_RUNTIME_DIR\`, the three guards for a CLI spawned from a test, a sweep of scratch state chained into the server command, waits with their own timeouts after a server round trip, no assertion on a screenshot alone
4. Give the test server its own device directory through \`c.DeviceBridge.device_dir\` in \`ui-tests/jupyter_server_test_config.py\`, so it never shares one with the workstation's lab
5. Build the simulation: one plain script that defines \`navigator.serial\` and \`navigator.usb\` in the page (as an init script) and in the worker. A page init script does not run in a worker: wrap \`Worker\` in the page so the worker first loads the simulation and then the real Blob through \`importScripts\`. The page side and the worker side share grants and recorded calls over a \`BroadcastChannel\`. The simulated serial port echoes, records every open with its options, every signal change and every close, can refuse to open with a given error, and can send bytes on its own. The simulated USB device has descriptors, answers \`GET_DESCRIPTOR\`, has a bulk loopback, and can refuse an operation with a given error name and message. The grant dialogs record the filters they were called with and can be told to refuse
6. A small Python tool in \`ui-tests/\` that opens a virtual device path with termios, sets a baud rate, writes and reads; the tests run it as a child process, with and without \`jupyterlab-device run\`
7. Write the specs. Each test title starts with the criterion id. Each asserts on state: the device record from the server, what the simulation recorded, the output and exit status of the real CLI, the text of a row. Then run the suite until it is green, and prove for at least six tests that they can fail: break the behaviour, see red, restore
8. Finish with \`make test\`, \`jlpm lint:check\`, the Galata suite, and \`GRAPHIFY_OUT=tmp/graphify-out graphify update .\`

## Criteria you prove with functional tests

ACC-SERIAL-1, 2, 5, 6, 9, 14, 15, 17, 18, 19. ACC-PROF-23, 24, 31. ACC-SHIM-33. ACC-MON-39, 43. ACC-USB-45, 46, 47, 48, 49, 51, 54, 55, 60. ACC-PANEL-64, 65, 66, 67, 68, 69, 70, 71. ACC-TERM-74, 75. Keep the template's activation test.

The serial terminal test runs the real thing: the lab command opens a lab terminal, the real \`jupyterlab-device terminal\` starts pyserial's miniterm on the virtual device, the simulated port's output must appear in that terminal and typed keys must reach the simulated port. The lab terminal draws on a canvas, so read its text from the terminal widget's buffer through \`window.jupyterapp\`, not from the DOM. The CLI inside that terminal finds its server through \`jupyter server list\`: the test server's environment must list only itself (private \`JUPYTER_RUNTIME_DIR\`) and carry no hub variables (\`JUPYTERHUB_*\`, \`JPY_*\`), as \`${SIBLINGS}/jupyterlab_galaxahub_motd_extension/ui-tests/playwright.config.js\` removes them.

## Defects

A product defect that a functional test shows after that part's own tests were green is filed and closed through \`pm-tools\` in \`docs/defects-device-bridge.md\`, author \`@kj\`: \`pm-tools add\` with a category, \`--severity\` (you choose it), \`--title\`, \`--text\`, \`--repro\`; \`pm-tools root-cause\` once you know why; \`pm-tools close\` with \`--evidence\` naming the test that was red before and green after. Read \`pm-tools add --help\`, \`pm-tools close --help\` and \`/home/lab/.claude/plugins/cache/stellarshenson-marketplace/project-management/1.8.18/skills/project-management/references/defect-tracking.md\` first. Never edit that file by hand. Do not touch \`docs/acc-crit-device-bridge.md\`; the verifier closes criteria.

## References to read first

- \`${SIBLINGS}/jupyterlab_voice_capture_extension/ui-tests/tests/voice_capture.spec.ts\`: an init script that instruments the page, a helper process beside the browser

# Reports of the four parts

\`\`\`json
${JSON.stringify(reports, null, 1)}
\`\`\`
`

// ----------------------------------------------------------------------------- Documents

const docs = integrateReport => head('the documents', 'docs') + `
Write what a user and an AI agent read, and the test that holds the README to the brief.

## Files you own

- \`README.md\`, \`jupyterlab_device_bridge_extension/tests/test_readme.py\`
- \`.claude/CLAUDE.md\`: only the section "Project Context", from the paragraph "The three parts the brief requires" to the end of that section. Replace the paragraph "State at project creation" with the architecture as built: the Python modules, the TypeScript modules, the CLI, the tests, one line each, as the sibling \`${SIBLINGS}/jupyterlab_advanced_html_viewer_extension/.claude/CLAUDE.md\` does
- Fix a wrong or missing \`--help\` text in \`jupyterlab_device_bridge_extension/cli.py\` and a wrong statement in \`.agents/skills/jupyterlab-device-bridge-extension/SKILL.md\` when you find one; nothing else in the code

## The README

Check every statement against the code and against the output of the real commands (\`jupyterlab-device --help\` and each subcommand's help). Sections, in this order, and nothing after Uninstall:

1. Title, the seven badges as they are, the two opening paragraphs and the path diagram as they are
2. A note in place of the scaffold note: the extension is tested against simulated devices in the browser; no test used a physical board; the criteria that need one are open in \`docs/acc-crit-device-bridge.md\`
3. Features: short bullets, what exists now
4. How it works: the parts and the path, from docs/design.md, in plain words
5. Using it in the lab: the panel, the commands, the setting that shows the Devices menu, the serial terminal (pyserial's miniterm in a lab terminal, with the keys that leave it), the status bar item
6. Serial ports: the virtual device path, the profiles as a table, the preload shim and how it is packaged (built on first use with the system C compiler; a statically linked tool does not load it)
7. USB devices: device requests, the Python client, the pyusb backend, and how a program is pointed at it, pyOCD as the described case; say plainly that this was not run against pyOCD
8. A table from device kind to the Windows driver it needs. The rows come from docs/brief.md, "Statements from knowledge, not tested"; say above the table that it is from knowledge and not tested here
9. Working with an AI agent: the upload and monitor commands for each board family (AVR with avrdude: Uno, Nano, Mega, and ATtiny through an Arduino as ISP; STM32 with stm32flash and with pyOCD; ESP32 and ESP8266 with esptool, with \`--before no-reset\` on a profile and with its own reset under \`run\`), then where the agent skill is and the two link lines the jupyterlab-extension skill prescribes
10. Command line: one table of the commands
11. Security: what is behind Jupyter's authentication, the grant, one tab per device, the device directory
12. Limits: the six items of docs/brief.md under "Not in the first version"
13. Requirements (HTTPS or localhost stated here), Install, Uninstall

## Writing rules

Plain literal English for a reader who takes every word literally: no metaphor, no idiom, no slang, no em-dash (use a spaced hyphen), unicode arrows, no emoji, no full stop at the end of a bullet. Never state that anything works with a physical board. Short: one overview sentence or two per section, then bullets or a table.

## Criteria you prove with pytest

ACC-CLI-87, 88, 89, 90 in \`test_readme.py\`, each test title starting with its id. The tests read the README and fail when the section, the table or the phrases are missing.

## Test command

\`python -m pytest jupyterlab_device_bridge_extension/tests/test_readme.py -q\`, and \`export PATH="$PWD/.nodeenv/bin:$PATH"; jlpm prettier:check\` for the README.
` + carry('integration', integrateReport)

// -------------------------------------------------------------------------------- Verify

const verify = round => `Working directory: ${ROOT}

You are the independent verifier of this build, round ${round}. You did not write this code and you owe it nothing. Read \`.claude/agents/device-bridge-engineer.md\` for the project rules (git, versions, hardware claims, network), then \`docs/design.md\` and \`docs/acc-crit-device-bridge.md\`. You change no product code and no test. You run, read, judge, and write the two trackers through \`pm-tools\` only.

A criterion is met only when a test whose title starts with its id ran green in a run you made yourself in this round, and that test would go red if the behaviour broke. A green suite you cannot explain proves nothing.

## Gates, in this order

Put the project node first: \`export PATH="$PWD/.nodeenv/bin:$PATH"\`. Redirect long output to \`logs/verify-${round}-<name>.log\` and read the file.

1. \`make test\`: Jest, pytest, the authentication gate
2. \`jlpm lint:check\`
3. \`make install\`, then \`jupyter labextension list\` and \`jupyter server extension list\` show the extension OK
4. The wheel in \`dist/\`: it holds the shim C source, the agent skill under \`share/jupyter/agents/skills/jupyterlab-device-bridge-extension/\`, the \`jupyterlab-device\` entry point, and no path twice
5. In \`ui-tests/\`: \`JUPYTER_TEST_PORT=8896 jlpm playwright test > ../logs/verify-${round}-galata.log 2>&1; echo "exit: $?"\`
6. \`pm-tools check docs --strict\`
7. \`jupyterlab-device --help\` and the help of every subcommand exit 0

## Criteria audit

For every open criterion that is not in the category BOARD (a rejected criterion is not audited): find the tests whose titles start with its id (\`grep -rn "ACC-<CAT>-<N>" jupyterlab_device_bridge_extension/tests src/__tests__ ui-tests/tests\`), check that the test does what the criterion's \`test:\` line says, and that it ran green in your runs above. A criterion tagged FUNCTIONAL needs its Galata test; one tagged UNIT needs its pytest or Jest test; one tagged both needs both.

## Mutation checks

Prove that tests can fail. For all seven CRITICAL criteria and for at least two more criteria of every other category except BOARD: copy the product file to \`tmp/mutation/\` first, break the one behaviour the criterion states, run only the named test, record whether it went red, then restore the file from your copy and confirm with \`cmp\` that it is byte-identical. A test that stays green under its mutation is a failure of that criterion. Never use git to restore; nothing is committed.

## Closing

Close each proven criterion: \`pm-tools close docs/acc-crit-device-bridge.md --id <ID> --author @kj --event "verified" --evidence "<the test, the tier, the result of your run>"\`. Evidence is one line: which test, which run, what it showed. Leave every BOARD criterion open. Leave open every criterion you could not prove and list it under \`failures\` with the command and output lines that show why. A product defect you find goes into \`docs/defects-device-bridge.md\` through \`pm-tools add\` with a severity you choose and a \`--repro\` line; do not fix it. Read \`pm-tools close --help\` and \`pm-tools add --help\` first.

Write your report to \`logs/dev-workflow/verify-${round}.md\` and return the same facts in the structured output. \`failures\` empty means: every gate green and every non-BOARD criterion closed.
`

const repair = (round, verdict) => head(`repair round ${round}`, `repair-${round}`) + `
The independent verifier could not close some criteria or found a red gate. Fix each failure at its cause.

## What you may do

- Change any product file or test. Before you change code, run \`GRAPHIFY_OUT=tmp/graphify-out graphify update .\` and \`GRAPHIFY_OUT=tmp/graphify-out graphify affected "<symbol>"\`, and keep each change inside what that lists
- Run the build: \`make test\`, \`make install\`, and in \`ui-tests/\` \`JUPYTER_TEST_PORT=8897 jlpm playwright test\`, output redirected to \`logs/repair-${round}-<name>.log\`
- First a safety copy: \`mkdir -p tmp/snapshots && tar czf tmp/snapshots/before-repair-${round}.tgz --exclude=./node_modules --exclude=./.nodeenv --exclude=./tmp --exclude=./dist --exclude=./lib --exclude=./.git --exclude=./ui-tests/node_modules .\`

## Rules for a fix

- A missing test: write the test the criterion's \`test:\` line describes, title starting with the id, and show that it fails when the behaviour is broken
- A red test: find out whether the product or the test is wrong, and fix that one. Never weaken an assertion to get green
- A test that stayed green under its mutation: make the test assert the behaviour
- An open defect in \`docs/defects-device-bridge.md\`: record the cause with \`pm-tools root-cause\`, fix it, close it with \`pm-tools close --evidence\`, author \`@kj\`
- Do not close criteria; the verifier does that in the next round
- When a fix changes the contract, change the line of \`docs/design.md\` that states it

Finish with \`make test\`, \`jlpm lint:check\` and the Galata suite green, then \`GRAPHIFY_OUT=tmp/graphify-out graphify update .\`.

# The verifier's findings

\`\`\`json
${JSON.stringify({ failures: verdict.failures, gates: verdict.gates.filter(g => !g.passed) }, null, 1)}
\`\`\`
`

// ------------------------------------------------------------------------------- Script

// Two tracks with no barrier between their stages: the CLI needs only the server, the user
// interface needs only the worker.
const tracks = await pipeline(
  [
    { first: SERVER, firstLabel: 'server', second: cli, secondLabel: 'cli' },
    { first: WORKER, firstLabel: 'worker', second: ui, secondLabel: 'ui' },
  ],
  track => agent(track.first, { ...EXECUTOR, label: track.firstLabel, phase: 'Core', schema: REPORT }),
  (report, track) =>
    agent(track.second(report), { ...EXECUTOR, label: track.secondLabel, phase: 'Surface', schema: REPORT }).then(second => ({
      [track.firstLabel]: report,
      [track.secondLabel]: second,
    })),
)

const reports = Object.assign({}, ...tracks.filter(Boolean))
const missing = ['server', 'cli', 'worker', 'ui'].filter(name => !reports[name])
if (missing.length) {
  log(`No report from: ${missing.join(', ')}. Integration reads those parts from disk.`)
}

phase('Integrate')
const integrated = await agent(integrate(reports), { ...EXECUTOR, label: 'integrate', phase: 'Integrate', schema: REPORT })

phase('Documents')
const documented = await agent(docs(integrated), { ...EXECUTOR, label: 'docs', phase: 'Documents', schema: REPORT })

phase('Verify')
const MAX_ROUNDS = 3
const verdicts = []
let round = 1
let verdict = await agent(verify(round), { ...EXECUTOR, label: `verify-${round}`, phase: 'Verify', schema: VERDICT })
verdicts.push(verdict)
while (verdict && verdict.failures.length > 0 && round < MAX_ROUNDS) {
  log(`Verify round ${round}: ${verdict.failures.length} failure(s), ${verdict.closed.length} criteria closed. Repairing.`)
  await agent(repair(round, verdict), { ...EXECUTOR, label: `repair-${round}`, phase: 'Verify', schema: REPORT })
  round += 1
  verdict = await agent(verify(round), { ...EXECUTOR, label: `verify-${round}`, phase: 'Verify', schema: VERDICT })
  verdicts.push(verdict)
}
if (!verdict) {
  log('The last verifier returned nothing. Its round has no verdict.')
} else if (verdict.failures.length > 0) {
  log(`Stopped after ${round} verify round(s) with ${verdict.failures.length} failure(s) left. They are in the result.`)
} else {
  log(`Verify round ${round}: every gate green, no failure left.`)
}

return { reports, integrated, documented, rounds: round, verdict, verdicts }
