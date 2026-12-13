export type CurriculumEntry = {
  name: string;
  position: string;
  type: string;
  source: string;
  notes: string;
  links: { label: string; url: string }[];
};

type Entry = string | [string, string?, [string, string][]?];
const entries: CurriculumEntry[] = [];
function group(source: string, position: string, type: string, items: Entry[]) {
  for (const item of items) {
    const [name, notes = '', links = []] = typeof item === 'string' ? [item] : item;
    entries.push({ name, notes, links: links.map(([label, url]) => ({ label, url })), position, type, source });
  }
}

group('Partner drills', '', 'Movement / Drill', [
  'Arm Drag', 'Russian / 2-on-1', 'Leg Pass', 'Kimura Sit-Ups',
]);
group('Partner drills', 'Mount — top', 'Movement / Drill', ['Armbar (Mount)']);
group('Partner drills', 'Guard — bottom', 'Movement / Drill', ['Armbar (Guard)']);
group('Line drills', 'Solo / Not applicable', 'Movement / Drill', [
  'Break Fall with Technical Stand-Up', 'Hip Escapes', 'Forward Rolls', 'Backward Rolls',
  'Penetration Steps with Sprawl', 'Front Shrimp', 'Lunges with Reach',
]);
group('Movements', 'Solo / Not applicable', 'Movement / Drill', [
  'Hip Escape', 'Penetration Step', 'Alligator Walks', 'Chair Walks', 'Break Falls', 'Forward Rolls', 'Backward Rolls',
]);
group('Positions & Control: Guard', 'Guard — bottom', 'Control', [
  'Open Guard (Maintaining Posture & Position)', 'Closed Guard (Maintaining Posture & Position)', 'Butterfly Guard',
]);
group('Positions & Control: Guard', 'Half guard — bottom', 'Control', ['Half Guard']);
group('Positions & Control: Guard', '', 'Control', [
  ['Wrestlers Pin', "The arm near the legs is on the opponent's hip, by my hips. The arm near the head is over the opponent's body.", [['Video reference', 'https://youtu.be/z6nR8ZU1zCE?si=0wvNuw7SdRNvvnqv&t=98']]],
  'Hip Block Pin',
]);
group('Positions & Control: Side Control & North/South', '', 'Control', ['Control']);
group('Positions & Control: Side Control & North/South', '', 'Transition', ['Transition']);
group('Positions & Control: Knee on Belly', 'Knee-on-belly — top', 'Transition', ['Getting to Knee on Belly']);
group('Positions & Control: Knee on Belly', 'Knee-on-belly — bottom', 'Defense', ['Framing']);
group('Positions & Control: Mount', 'Mount — top', 'Transition', ['Taking Mount']);
group('Positions & Control: Mount', 'Mount — top', 'Control', ['Full Mount', 'Low Mount (Gracie Ride)', 'Tactical Mount']);
group('Positions & Control: Mount', 'Mount — bottom', 'Defense', ['Framing & Set Up']);
group('Positions & Control: Back Mount', 'Back control — attacking', 'Transition', ['Taking the Back']);
group('Positions & Control: Back Mount', 'Back control — attacking', 'Control', [['Back Mount', 'Seated behind the person with a seat belt grip.']]);
group('Positions & Control: Back Mount', 'Back control — defending', 'Defense', ['Grips']);
group('Gripping & Ties', 'Standing', 'Grip / Tie', [
  ['Collar Tie', 'Grabbing the lapel or back of the neck.'],
  ['Collar/Sleeve Grips (Basic Judo Grip)', 'Same side grips with one hand to the wrist and one to the lapel.'],
  ['Cross Collar/Sleeve Grips', 'One arm is crossed either the wrist or the lapel.'], 'Russian / 2-on-1', 'Pummeling',
]);
group('Sweeps: Closed / Open Guard', 'Guard — bottom', 'Sweep', [
  ['Scissor Sweep', '', [['Gi Scissor', 'https://youtube.com/shorts/nVRzhBr4tj8?si=Ffp1gGXROXzdzMzF'], ['No Gi Scissor', 'https://www.youtube.com/shorts/lXARLAPD8wM']]],
  ['Knee Push', 'No Gi Knee Push: Same as gi but grab tricep and collar tie.', [['Gi Knee-Push', 'https://youtube.com/results?search_query=bjj+knee+push+sweep']]],
  ['Hip Bump / Sit Over', '', [['Hip Bump Sweep', 'https://www.youtube.com/shorts/YOLCyeCiIc8']]],
]);
group('Sweeps: Half Guard', 'Half guard — bottom', 'Sweep', ['Underhook to Knee Pick', 'Underhook to Ankle Roll']);
group('Sweeps: Butterfly Guard', 'Guard — bottom', 'Sweep', [
  ['Basic Angled Sweeps (Both Arms)', '', [['Video Reference', 'https://www.youtube.com/watch?v=Fp_QovEcig4'], ['Butterfly Sweep', 'https://www.youtube.com/shorts/OV2ogbuobVw']]],
]);
group('Sweeps: Knee on Belly Defense', 'Knee-on-belly — bottom', 'Sweep', [
  ['Arm Rotation Sweep', '', [['Video Reference', 'https://www.youtube.com/watch?v=jHqMsiEkBi4']]],
]);
group('Guard Passes: General / Closed & Open Guard', 'Guard — top', 'Guard pass', [
  ['Stack Pass', '', [['Stack Pass', 'https://www.youtube.com/shorts/zhrq3EZHPr0']]],
  'Inside Knee Cut', 'Outside Knee Cut',
  ['Torreando / Leg Bundle', '', [['The Double Leg Guard Pass', 'https://www.youtube.com/watch?v=Q5vfH9d4_a0'], ['Toreando Pass', 'https://www.youtube.com/shorts/IcyRg4i37Ao']]],
  ['Leg Drag Pass', '', [['Video Reference', 'https://www.youtube.com/shorts/kDHJVXnFt-w']]],
]);
group('Guard Passes: Half Guard', 'Half guard — top', 'Guard pass', [
  ['Knee Cut', '', [['Video Reference', 'https://www.youtube.com/watch?v=wPUGcwDzeS0']]], 'Leg Lace',
]);
group('Guard Passes: Butterfly Guard', 'Guard — top', 'Guard pass', ['Toreando', 'Bus Driver']);
group('Escapes & Defenses: Side Control & North/South', '', 'Escape', [
  ['Guard Recovery', '', [['4 Escapes from Side Control', 'https://www.youtube.com/shorts/HuWBCy6GUJw']]],
  ['Belly Down / Single Leg Escape', 'Not quite what Jeff showed me (first video).', [['Single Leg from Bottom Side Control', 'https://www.youtube.com/shorts/iQzmjeD0i8s'], ['Side Control to Single Leg Takedown', 'https://www.youtube.com/watch?v=G4aGPfYXVa8']]],
  'Ramp Escape',
]);
group('Escapes & Defenses: Mount', 'Mount — bottom', 'Escape', ['Buck & Roll', 'Hip Escape']);
group('Escapes & Defenses: Knee on Belly', 'Knee-on-belly — bottom', 'Escape', [
  'Bridge to Half Guard', ['Arm Rotation Sweep', '', [['Video Reference', 'https://www.youtube.com/watch?v=jHqMsiEkBi4']]],
]);
group('Escapes & Defenses: Back', 'Back control — defending', 'Escape', [
  ['Hip Down Escape', '', [['Back Escape', 'https://www.youtube.com/shorts/ERyFTSgGNTY']]],
  ['Drive Over Escape', '', [['Overhook Side Back Escape', 'https://www.youtube.com/shorts/UXP4W5LLFro']]],
]);
group('Takedowns & Stand-Up: T-Position / Rear Body Lock', 'Standing', 'Takedown', [
  ['Hip Toss', '', [['Judo Hip Throw', 'https://www.youtube.com/shorts/d07rTn41qQg']]],
  ['Sit Down', '', [['3 Rear Body Lock Takedowns', 'https://www.youtube.com/shorts/HjO5wWoEJBI']]],
  ['Leg Trip', '', [['Rear Body Lock Leg Trip', 'https://www.youtube.com/shorts/7PhUR_JKCOs']]], 'Single Leg',
]);
group('Takedowns & Stand-Up: Collar Ties & Pummeling', 'Standing', 'Takedown', [
  'Duck Under', 'Hip Toss (from Pummeling)', ['Body Fold', '', [['Body Fold Takedown', 'https://www.youtube.com/shorts/HB1H_M5xrwI']]],
]);
group('Submissions: Guard', 'Guard — bottom', 'Submission', [
  ['Cross Choke / Cross Collar', '', [['Cross Collar Choke from Closed Guard', 'https://www.youtube.com/shorts/zJ1HZibeE3Q']]],
  ['Palm Up / Palm Down', 'Same as above, but one palm is up and one is down.', [['Cross Collar Choke from Closed Guard', 'https://www.youtube.com/shorts/zJ1HZibeE3Q']]],
  ['Triangle', '', [['Triangle from Closed Guard', 'https://www.youtube.com/shorts/RVUL6KNBNG0']]],
  ['Armbar', '', [['Armbar from Closed Guard', 'https://www.youtube.com/shorts/ug5Knk1HlsY']]],
  ['Kimura', '', [['Kimura from Closed Guard', 'https://www.youtube.com/shorts/BPqy9gG4DYs']]],
  ['Guillotine', '', [['Guillotine from Closed Guard', 'https://www.youtube.com/shorts/EIPmckvI8Gk']]],
]);
group('Submissions: Side Control', 'Side control — top', 'Submission', [
  ['Drop Choke', 'Without a Gi lock hands.', [['Baseball Bat Choke from Side Control', 'https://www.youtube.com/shorts/r7AcxqBbdyU']]],
  'Baseball Bat Choke',
  ['Americana', '', [['Side Control Submissions', 'https://www.youtube.com/shorts/mBoxxfMZNJE']]],
  ['Straight Armlock', '', [['Side Control Submissions', 'https://www.youtube.com/shorts/mBoxxfMZNJE']]],
  ['Kimura', '', [['Side Control Submissions', 'https://www.youtube.com/shorts/mBoxxfMZNJE']]],
  ['Spinning Armbar', '', [['Step Around Armbar from Side Control', 'https://www.youtube.com/shorts/j8gYhUtrgmY']]], 'Trinity',
]);
group('Submissions: Knee on Belly', 'Knee-on-belly — top', 'Submission', ['Far Side Armbar', 'Baseball Bat Choke', 'Cross Choke']);
group('Submissions: Mount', 'Mount — top', 'Submission', [
  ['Cross Choke', '', [['Mounted Cross Choke', 'https://www.youtube.com/shorts/sYeKzpazoek']]],
  ['Palm Up / Palm Down', 'Same but different grips.', [['Mounted Cross Choke', 'https://www.youtube.com/shorts/sYeKzpazoek']]],
  ['Armbar', '', [['Armbar from Mount', 'https://www.youtube.com/shorts/45SGFHd2SmE']]],
  ['Americana', '', [['Americana Tutorial', 'https://www.youtube.com/shorts/6W9yVDLSZIk']]],
  ['Head & Arm Triangle', '', [['Head & Arm Choke', 'https://www.youtube.com/shorts/1o9yCdCOT2w']]], 'Trinity',
]);
group('Submissions: Back', 'Back control — attacking', 'Submission', [
  'Rear Naked Choke (RNC)', 'Short Choke', 'Bow & Arrow',
  ['Sliding Collar', '', [['Collar Choke from Back Control', 'https://www.youtube.com/shorts/WRhF9jNVfYA']]],
  ['Armbar', '', [['Armbar from the Back', 'https://www.youtube.com/shorts/LIJ1YwDndQc']]],
]);
group('Self-Defense: Head Lock & Strike Defense', 'Standing', 'Self-defense', [
  ['Standing Headlock Escape', '', [['Headlock Escape', 'https://www.youtube.com/shorts/AR8cqqQSxbs']]],
  ['Clinch Enter Punch Defense', '', [['Punch Defense', 'https://www.youtube.com/shorts/Hf0AiNPOUzY']]],
]);
group('Self-Defense: Head Lock & Strike Defense', '', 'Self-defense', [
  ['Ground Headlock Escape', '', [['Ground Headlock Escape', 'https://www.youtube.com/shorts/OkHSpJBELlA']]],
  ['Punch Block Defense Ground', '', [['Ground Punch Defense', 'https://www.youtube.com/shorts/V7edIV5EVKQ']]],
]);
group('Self-Defense: RNC Defense', 'Standing', 'Self-defense', [
  ['Pull Back Defense (Standing)', '', [['Standing Rear Choke Defense', 'https://www.youtube.com/shorts/_E_fIjKjPXk']]],
]);
group('Self-Defense: RNC Defense', '', 'Self-defense', [
  ['RNC Defense (Ground)', '', [['Rear Naked Choke Defense', 'https://www.youtube.com/shorts/xY_XbpL7RdQ']]],
]);
group('Self-Defense: Guillotine Defense', '', 'Self-defense', [
  ['Arm Over Shoulder to Trip', '', [['Standing Guillotine Escape', 'https://www.youtube.com/shorts/0wiJCUWBcrc']]],
  ['Ear to Chest to Bodylock', '', [['Guillotine Escape by Stacking', 'https://www.youtube.com/shorts/uhrwpHZ408c']]],
]);
group('Self-Defense: Choke / Chest Push Defense', '', 'Self-defense', ['Single Hand Throat / Chest Grab', 'Double Hand Chest Grab']);
group('Self-Defense: Wall Fighting', 'Standing', 'Self-defense', [
  'Off Wall: Blading Wall Neck Frame', 'Off Wall: Bladed Frame to Under Hook', 'Off Wall: Whizzer to Front Head Control',
  'Into Wall: Centerline Pin w/ Under Hook', 'Into Wall: Under Hook to Knee Tap',
]);
group('Striking & Base (Previously Crossed-Out Reference)', 'Standing', 'Striking', [
  'Jab', 'Cross', 'Hook', 'Front Kick to Knee', 'Elbow Strike', 'Knee Strike',
]);
group('Striking & Base (Previously Crossed-Out Reference)', '', 'Self-defense', [
  'Long Arm Striking Stance', 'Helmet Shield Position', 'Distance Control', 'Moving in Base', 'Ground Defensive Base',
  'Tactical Stand Up', 'Front Bear Hug (Over Arms)', 'Front Bear Hug (Under Arms)', 'Rear Bear Hug (Over Arms)', 'Rear Bear Hug (Under Arms)',
]);

export const curriculum = entries;
