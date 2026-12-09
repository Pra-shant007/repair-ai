export { catalog as demoScenarios, matchingGuides } from '../../../backend/src/catalog';

export interface IKnowledgeItem {
  title: string;
  deviceType: string;
  summary: string;
  symptoms: string[];
  toolsNeeded: string[];
  difficulty: 'Beginner' | 'Intermediate' | 'Expert';
  reference?: string;
}

export const knowledgeBaseData: IKnowledgeItem[] = [
  {
    title: 'MacBook won’t turn on',
    deviceType: 'Laptop Repairs',
    summary: 'Check the charger and outlet, disconnect accessories, and follow Apple’s power button checks before considering service.',
    symptoms: ['No power', 'Blank screen', 'Intel SMC reset'],
    toolsNeeded: ['Compatible charger', 'Working outlet'],
    reference: 'https://support.apple.com/en-us/102623',
    difficulty: 'Beginner'
  },
  {
    title: 'Galaxy phone won’t charge',
    deviceType: 'Mobile Repairs',
    summary: 'Check the cable and charger. If the phone reports moisture, unplug it and follow Samsung’s drying guidance before trying wired charging again.',
    symptoms: ['Slow charging', 'Moisture alert', 'No charge'],
    toolsNeeded: ['Compatible charger and cable'],
    reference: 'https://www.samsung.com/ae/support/mobile-devices/what-to-do-if-your-galaxy-phone-is-not-charging/',
    difficulty: 'Intermediate'
  },
  {
    title: 'Desktop PC has no power',
    deviceType: 'PC Repairs',
    summary: 'Check the outlet, power cord, and external connections. If there is a burning smell or visible damage, disconnect power and arrange service.',
    symptoms: ['Sudden power off', 'Bulging motherboard caps', 'Burnt electronics smell'],
    toolsNeeded: ['Working outlet', 'Compatible power cord'],
    reference: 'https://www.dell.com/support/contents/en-us/article/product-support/self-support-knowledgebase/fix-common-issues/no-power',
    difficulty: 'Expert'
  },
  {
    title: 'Printer won’t recognize a cartridge',
    deviceType: 'Printer Repairs',
    summary: 'Match the cartridge to your printer model. Follow the printer’s on-screen instructions for reinstalling it, then use the model’s support guide if the error returns.',
    symptoms: ['Cartridge not recognized', 'False empty alerts', 'Streaky lines'],
    toolsNeeded: ['Printer model number', 'Compatible cartridge'],
    difficulty: 'Beginner'
  },
  {
    title: 'Router has no power',
    deviceType: 'Router Repairs',
    summary: 'Check the outlet and the manufacturer-approved power adapter. If there are still no lights, consult the model’s support guide.',
    symptoms: ['Status LED flickering', 'Frequent disconnects', 'No power response'],
    toolsNeeded: ['Working outlet', 'Manufacturer-approved adapter'],
    difficulty: 'Intermediate'
  }
];
