import models from './guides.json';
import { extendedGuides } from './extendedGuides';

export interface Guide {
  deviceName: string;
  deviceType: string;
  issue: string;
  steps: { stepIndex: number; stepTitle: string; safetyRisk: 'safe' | 'medium' | 'high'; warningText?: string }[];
  chatContext: string;
  reference?: string;
}

const modelIssues: Record<keyof typeof models, string> = {
  laptop_ram_upgrade: 'Upgrade removable memory',
  ssd_installation: 'Install a compatible SSD',
  laptop_not_booting: 'Mac will not turn on',
  broken_charging_port: 'Troubleshoot the charging port',
  wifi_adapter_issue: 'Troubleshoot Wi-Fi',
};

export const catalog: Record<string, Guide> = Object.fromEntries(
  Object.entries(models).map(([id, model]) => [id, { ...model, issue: modelIssues[id as keyof typeof models] }])
) as Record<string, Guide>;

const families: [string, RegExp][] = [
  ['Keyboard', /keyboard|keypad/], ['Mouse', /\bmice\b|\bmouse\b|trackball/],
  ['Headphones', /headphone|headset|earbud|earphone|airpods|galaxy buds/],
  ['Speaker', /speaker|soundbar/], ['Smartwatch', /smartwatch|smart watch|fitness tracker|apple watch|galaxy watch/],
  ['Tablet', /tablet|ipad|galaxy tab|kindle|e-reader/], ['Phone', /phone|handset|galaxy s\d|pixel \d|oneplus/],
  ['Laptop', /laptop|notebook|chromebook|macbook|thinkpad|vivobook/], ['Desktop', /desktop|imac|\bpc\b/],
  ['Display', /monitor|television|\btv\b|projector/], ['Printer', /printer|scanner|deskjet|laserjet/],
  ['Router', /router|modem|mesh node|access point/], ['Controller', /gamepad|controller/], ['Console', /console|playstation|xbox|nintendo/], ['Camera', /camera|webcam|dslr/], ['Storage', /ssd|hard drive|flash drive|memory card|external drive/],
  ['Power bank', /power bank|powerbank|portable charger/], ['Remote', /remote control|\bremote\b/],
  ['Fan', /\bfan\b/], ['Vacuum', /vacuum/], ['Appliance', /washer|washing machine|refrigerator|freezer|microwave|dishwasher|air conditioner|dryer|kettle/],
];

export const deviceFamilies = [...families, ...extendedGuides].map(([name]) => name);

function add(id: string, deviceType: string, issue: string, ...instructions: string[]) {
  catalog[id] = {
    deviceType, deviceName: deviceType, issue,
    chatContext: issue + '. Use external checks and ask for the exact model before recommending parts.',
    steps: instructions.map((stepTitle, index) => ({ stepIndex: index + 1, stepTitle, safetyRisk: 'safe' })),
  };
}

add('phone_charge', 'Phone', 'Battery will not charge',
  'Check for a moisture alert, swelling, or a damaged port. Stop charging if any is present.',
  'Try one known-good compatible cable and charger in a working outlet.',
  'Check the battery settings and test whether the charge level rises. If it stays flat, record the model and charging message for service.');
add('phone_network', 'Phone', 'Cannot connect to Wi-Fi',
  'Check whether a second device can join the same network.', 'Turn Wi-Fi off and back on, select the correct network, and reconnect.', 'Test the phone on another trusted network to narrow the fault to the phone or router.');
add('tablet_touch', 'Tablet', 'Touchscreen is unresponsive',
  'Disconnect accessories and clean the screen with a dry microfiber cloth.', 'Restart using the manufacturer’s instructions for the exact model.', 'Test several screen areas in two apps and record any consistently unresponsive area.');
add('laptop_display', 'Laptop', 'Screen stays blank',
  'Check power indicators and raise display brightness.', 'Disconnect external displays and docks, then try the built-in display again.', 'If supported, test an external monitor and record which display shows the startup screen.');
add('laptop_charge', 'Laptop', 'Battery will not charge',
  'Inspect the adapter and charging port for damage. Stop if the battery is swollen.', 'Connect the manufacturer-approved adapter directly to a working outlet and the laptop.', 'Check battery status and any charging limit in the manufacturer’s utility.');
add('desktop_start', 'Desktop', 'No picture at startup',
  'Check whether the PC and monitor each show a power light.', 'Select the monitor input that matches the connected video cable.', 'Test a known-good cable or display and record any startup light or beep pattern.');
add('display_signal', 'Display', 'No picture or no signal',
  'Open the display’s own menu to check whether it can draw an image.', 'Select the input used by the source and reconnect the video cable.', 'Try another known-good source and cable one at a time.');
add('printer_queue', 'Printer', 'Jobs will not print',
  'Read the printer display and check its paper supply and covers.', 'Check that the print queue targets this printer and is online.', 'Run the printer’s built-in test page. If it prints, check the connection and queue on the sending device.');
add('router_network', 'Router', 'Internet connection drops',
  'Check whether one client or every connected device loses connectivity.', 'Inspect the external WAN cable and note the internet status light.', 'Use the router status page to check WAN connectivity. Record outages before contacting the provider.');
add('headphones_audio', 'Headphones', 'No sound or only one side works',
  'Check output selection, volume, and left/right balance on the source.', 'Reconnect the plug or re-pair wireless headphones using their pairing controls.', 'Test a second audio source to isolate the affected side or device.');
add('speaker_audio', 'Speaker', 'Speaker produces no sound',
  'Check power, mute, and volume on both the source and speaker.', 'Select the correct input and reconnect the audio cable or Bluetooth session.', 'Play a known-good audio track from another source.');
add('keyboard_input', 'Keyboard', 'Keys do not register',
  'Test the affected keys in a plain text editor.', 'Reconnect directly to the computer or check battery charge and pairing.', 'Test on another compatible device and note which keys still fail.');
add('mouse_input', 'Mouse', 'Pointer skips or does not move',
  'Check the sensor window and test on a clean matte surface.', 'Reconnect the receiver or USB cable directly and check battery charge.', 'Test on another computer to distinguish a host setting from a mouse fault.');
add('watch_sync', 'Smartwatch', 'Watch fails to sync',
  'Check that the watch is charged and near the paired phone.', 'Enable Bluetooth and check connection permissions in the companion app.', 'Start a manual sync and check the last successful sync time.');
add('console_video', 'Console', 'Console shows no picture',
  'Confirm that the console and display are powered on.', 'Connect the console directly to the correct HDMI input.', 'Test another compatible cable or display and record any error indicators.');
add('controller_pair', 'Controller', 'Controller will not pair',
  'Check charge and confirm the controller supports the host.', 'Use the manufacturer’s pairing sequence close to the host.', 'Test with a compatible data cable if supported and check whether buttons register.');
add('camera_image', 'Camera', 'Camera preview is blank',
  'Open the lens cover or privacy shutter and check camera mode.', 'For a webcam, close other camera apps and check permission. For a standalone camera, test its built-in preview.', 'Check a saved test image or try another compatible app to isolate a preview problem.');
add('storage_missing', 'Storage', 'Drive is not detected',
  'If the drive clicks or contains irreplaceable data, disconnect it and seek data recovery advice.', 'For external drives, check the data cable and try a compatible port directly.', 'Look for the drive in the operating system’s disk utility. Keep existing partitions intact and avoid formatting during diagnosis.');
add('powerbank_output', 'Power bank', 'Power bank does not charge a device',
  'Check the case and ports for swelling, heat, or damage. Stop use if anything looks abnormal.', 'Check the charge indicator and use the labeled output port.', 'Try a compatible cable and a second device, one change at a time.');
add('remote_input', 'Remote', 'Buttons do not control the device',
  'Check battery orientation and fit a matching fresh set if replaceable.', 'Clear the path to the receiver or check pairing for a wireless remote.', 'Test the device’s own controls to distinguish a remote problem from a receiver problem.');
add('fan_airflow', 'Fan', 'Fan does not move air',
  'Switch off and unplug before inspecting the exterior grille.', 'Check for blocked exterior vents without reaching through the guard.', 'With guards in place, test the normal speed controls. Stop if there is grinding or a burning smell.');
add('vacuum_suction', 'Vacuum', 'Low suction',
  'Switch off and disconnect power before checking user-serviceable parts.', 'Empty the bin and inspect the hose and filters according to the manual.', 'Reinstall dry filters and covers, then test suction on the normal setting.');
add('appliance_alert', 'Appliance', 'Appliance stops or shows a fault',
  'Read the exterior model label and copy the complete fault code.', 'Check door closure, selected mode, and any control lock described in the user manual.', 'Follow the manufacturer’s user-level fault-code guidance. Leave covers and internal electrical parts closed.');
add('general_check', 'Other electronics', 'Other problem / basic checks',
  'Read the model label and record the symptom or error code.', 'Find the manufacturer’s instructions for that model and check the normal controls and external connections.', 'Repeat the failing operation once if safe. Record the result for model-specific service if the fault persists.');

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const aliases = extendedGuides.flatMap(([family, alternatives, issue, ...steps]) => {
  add('device_' + normalize(family).replaceAll(' ', '_'), family, issue, ...steps);
  return [family, ...alternatives.split(',')].map(alias => ({ phrase: ' ' + normalize(alias) + ' ', family }));
}).sort((a, b) => b.phrase.length - a.phrase.length);

function specificFamily(value: string) {
  const words = ' ' + normalize(value) + ' ';
  return aliases.find(({ phrase }) => words.includes(phrase))?.family;
}

export function matchingGuides(deviceName: string, deviceType: string): string[] {
  const name = deviceName.trim().toLowerCase();
  const exact = Object.keys(models).filter(id => catalog[id].deviceName.toLowerCase() === name);
  const type = deviceType.toLowerCase();
  const family = specificFamily(name) ?? specificFamily(type)
    ?? families.find(([, pattern]) => pattern.test(type))?.[0] ?? families.find(([, pattern]) => pattern.test(name))?.[0];
  const general = Object.keys(catalog).filter(id => !Object.hasOwn(models, id) && catalog[id].deviceType === family);
  return [...exact, ...general, 'general_check'];
}
