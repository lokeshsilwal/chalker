/* The rules shown in the app. Edit the text here to add house rules. */
const RULES = [
  { id: 'basics', title: 'The basics', parts: [
    ['Setting up', ['The centre of the bull is 1.73 m (5 ft 8 in) above the floor.',
      'The throwing line, called the oche, is 2.37 m (7 ft 9¼ in) from the face of the board.']],
    ['Who goes first', ['Each player throws one dart at the bull. The closest goes first.',
      'In a match of several legs, the first throw moves to the next player each leg. Chalker does this for you.']],
    ['A visit', ['Players take turns. A turn is three darts and is called a visit.',
      'A dart that bounces out or falls off scores nothing and is not thrown again. Tap Miss.']],
    ['What the board is worth', ['Large areas score the number shown.', 'The thin outer ring is the double: twice the number.',
      'The thin inner ring is the treble: three times the number.', 'The outer bull is 25 and the inner bull is 50. The inner bull counts as a double.',
      'Anything outside the double ring scores nothing.']]
  ]},
  { id: 'x01', title: '301, 501 and 701', parts: [
    ['Aim', ['Be first to bring your score from the starting number down to exactly zero.']],
    ['How to play', ['Everything you hit is taken off your score.',
      'With double out, the dart that takes you to zero must be a double or the inner bull.',
      'With any out, any dart can finish.',
      'With double in, your score does not start moving until you hit a double. That double counts.']],
    ['Going bust', ['You bust if you go below zero.', 'With double out, you also bust if you leave 1, or reach zero without a double.',
      'A bust ends your visit, and your score goes back to what it was before the visit.']],
    ['Good to know', ['The best visit is 180: three treble 20s.', 'The highest double-out finish is 170: treble 20, treble 20, inner bull.',
      'From 170 down, Chalker suggests a finish whenever one is possible with the darts you have left.']]
  ]},
  { id: 'cricket', title: 'Cricket', parts: [
    ['Aim', ['Close 20, 19, 18, 17, 16, 15 and the bull, and have at least as many points as everyone else.']],
    ['How to play', ['Only those seven targets count. You can hit them in any order.',
      'A single is one mark, a double two and a treble three. Three marks close a number.',
      'The outer bull is one mark and the inner bull is two.']],
    ['Scoring points', ['Once you have closed a number, each extra mark scores its value for you while any opponent still has it open.',
      'When everyone has closed a number, it scores nothing.',
      'If you close everything but are behind, keep scoring on numbers your opponents have open.']],
    ['Variations', ['Cut-throat: extra marks give points to every opponent who has not closed the number. The lowest score wins.',
      'No points: the first player to close all seven wins.']],
    ['Reading the marks', ['One mark is a slash, two make a cross, and three put a circle round it.']]
  ]},
  { id: 'clock', title: 'Around the clock', parts: [
    ['Aim', ['Be first to hit 1 to 20 in order, then the bull.']],
    ['How to play', ['You only move on when you hit your current number. Any part of it counts: single, double or treble.',
      'You can move several numbers in one visit.', 'Either part of the bull finishes the leg.']],
    ['Variation', ['Skip ahead: a double moves you on two numbers and a treble three. You still have to hit the bull to finish.']]
  ]}
];
