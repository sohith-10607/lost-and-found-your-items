import type { LostFoundItem } from '../types/items.ts';

export function createSampleScenarioItems(): LostFoundItem[] {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000).toISOString();

  return [
    {
      id: 'lost-sample-id',
      type: 'lost',
      title: 'University Student ID on Navy Lanyard',
      category: 'ID Cards',
      description:
        'Blue and white student identification card clipped to a woven navy Huskies lanyard. Left on an oak table near the second-floor reading room windows.',
      privateDetails:
        'Name on card is Sarah J. Chen, Biology major, ID ends in 9073, valid 2023-2024.',
      location: 'Suzzallo Library, 2nd Floor Reading Room',
      campusZone: 'Central Quad',
      timestamp: hoursAgo(5),
      imageUrl: '/src/assets/images/sample_student_id_1796881725315.jpg',
      reporterName: 'Sarah Chen',
      reporterContact: 'schen@campus.edu',
      workflowStage: 'Reported',
      isSample: true,
      createdAt: hoursAgo(4.5),
    },
    {
      id: 'found-sample-id',
      type: 'found',
      title: 'Campus ID Card & Woven Lanyard',
      category: 'ID Cards',
      description:
        'Found a blue/white campus student ID attached to a dark navy woven lanyard on a wooden library study desk next to a coffee mug.',
      privateDetails:
        'Cardholder name Sarah J. Chen, ID number 24589073, Biology major, 2023-2024 term.',
      location: 'Suzzallo Library Window Table',
      campusZone: 'Central Quad',
      timestamp: hoursAgo(3.5),
      imageUrl: '/src/assets/images/sample_student_id_1796881725315.jpg',
      reporterName: 'Library Desk Staff',
      reporterContact: 'desk@library.campus.edu',
      workflowStage: 'Reported',
      isSample: true,
      createdAt: hoursAgo(3.2),
    },
    {
      id: 'lost-sample-earbuds',
      type: 'lost',
      title: 'White Wireless Earbuds Case with Mountain Sticker',
      category: 'Electronics',
      description:
        'Compact white wireless earbuds charging case with a small cobalt blue geometric mountain line sticker on the front.',
      privateDetails:
        'Blue geometric mountain decal centered below the amber pairing LED; left earbud tip is size small.',
      location: 'Red Square Courtyard Concrete Bench',
      campusZone: 'Central Quad',
      timestamp: hoursAgo(8),
      imageUrl: '/src/assets/images/sample_wireless_earbuds_1796881725310.jpg',
      reporterName: 'Liam Patel',
      reporterContact: 'lpatel@campus.edu',
      workflowStage: 'Reported',
      isSample: true,
      createdAt: hoursAgo(7),
    },
    {
      id: 'found-sample-earbuds',
      type: 'found',
      title: 'White Earbuds Charging Case (Stickered)',
      category: 'Electronics',
      description:
        'Turned in from an outdoor concrete bench in Red Square. Glossy white case with a small blue geometric decal on the front.',
      privateDetails:
        'Cobalt blue wireframe mountain peak sticker on the front lid; amber LED indicator; minor scuffing on upper lid.',
      location: 'Red Square Bench near Brick Hall',
      campusZone: 'Central Quad',
      timestamp: hoursAgo(6.5),
      imageUrl: '/src/assets/images/sample_wireless_earbuds_1796881725310.jpg',
      reporterName: 'Campus Security Patrol',
      reporterContact: 'patrol@campus.edu',
      workflowStage: 'Reported',
      isSample: true,
      createdAt: hoursAgo(6),
    },
    {
      id: 'lost-sample-wallet',
      type: 'lost',
      title: 'Cognac Brown Leather Bifold Wallet',
      category: 'Wallets',
      description:
        'Worn cognac brown full-grain leather bifold wallet with tan perimeter stitching. Last used paying for coffee at the student union cafe.',
      privateDetails:
        'Contains transit Orca pass, two debit cards ending in 4118, and a folded bookstore receipt from Table 4.',
      location: 'HUB Student Union Cafe, Table 4',
      campusZone: 'East Campus',
      timestamp: hoursAgo(12),
      imageUrl: '/src/assets/images/sample_leather_wallet_1796881725170.jpg',
      reporterName: 'Marcus Holloway',
      reporterContact: 'mholloway@campus.edu',
      workflowStage: 'Reported',
      isSample: true,
      createdAt: hoursAgo(11),
    },
    {
      id: 'found-sample-wallet',
      type: 'found',
      title: 'Brown Stitched Leather Bifold Wallet',
      category: 'Wallets',
      description:
        'Submitted by cafe barista after closing shift on a dark slate cafe table. Distressed brown leather with light contrast stitching.',
      privateDetails:
        'Intake tag #892 from Table 4; holds regional transit pass, bank card ending 4118, and folded campus bookstore receipt.',
      location: 'HUB Cafe Dark Slate Table 4',
      campusZone: 'East Campus',
      timestamp: hoursAgo(10.5),
      imageUrl: '/src/assets/images/sample_leather_wallet_1796881725170.jpg',
      reporterName: 'HUB Front Desk',
      reporterContact: 'hubdesk@campus.edu',
      workflowStage: 'Reported',
      isSample: true,
      createdAt: hoursAgo(10),
    },
    {
      id: 'lost-sample-textbook',
      type: 'lost',
      title: 'Hardcover Algorithms Textbook with Sticky Tabs',
      category: 'Books',
      description:
        'Thick 5th edition Computer Science Foundations & Advanced Algorithms hardcover textbook by Kahn, Chen & Patel with yellow and mint sticky note tabs.',
      privateDetails:
        'Tabs labeled Ch 4 Graphs, Sorting, and Exam Qs; pencil margin notes on BST complexity inside chapter 4.',
      location: 'Kane Hall Lecture Room 130',
      campusZone: 'North Campus',
      timestamp: hoursAgo(18),
      imageUrl: '/src/assets/images/sample_annotated_textbook_1796881726020.jpg',
      reporterName: 'Priya Nair',
      reporterContact: 'pnair@campus.edu',
      workflowStage: 'Reported',
      isSample: true,
      createdAt: hoursAgo(17),
    },
    {
      id: 'found-sample-textbook',
      type: 'found',
      title: 'Annotated Computer Science Hardcover Textbook',
      category: 'Books',
      description:
        'Thick orange-and-navy hardcover Computer Science textbook left on a lecture hall wooden desk. Filled with yellow and green sticky tabs.',
      privateDetails:
        '5th Edition by Kahn, Chen & Patel; green tab at bottom says Exam Qs and yellow tab reads Ch 4 Graphs.',
      location: 'Kane Hall 130 Front Row Desk',
      campusZone: 'North Campus',
      timestamp: hoursAgo(16),
      imageUrl: '/src/assets/images/sample_annotated_textbook_1796881726020.jpg',
      reporterName: 'Lecture Hall Custodian',
      reporterContact: 'facilities@campus.edu',
      workflowStage: 'Reported',
      isSample: true,
      createdAt: hoursAgo(15.5),
    },
    {
      id: 'found-sample-flask',
      type: 'found',
      title: 'Matte Navy Insulated Water Bottle',
      category: 'Personal Accessories',
      description:
        'Matte navy stainless steel insulated water bottle with black loop cap left on the wooden bleachers inside the recreation gym.',
      privateDetails:
        'White compass rose decal near the silver base rim and minor vertical scratch mid-body.',
      location: 'IMA Gymnasium Bleachers',
      campusZone: 'South Athletics',
      timestamp: hoursAgo(2),
      imageUrl: '/src/assets/images/sample_steel_flask_1796881726231.jpg',
      reporterName: 'IMA Equipment Desk',
      reporterContact: 'ima@campus.edu',
      workflowStage: 'Reported',
      isSample: true,
      createdAt: hoursAgo(1.5),
    },
  ];
}
