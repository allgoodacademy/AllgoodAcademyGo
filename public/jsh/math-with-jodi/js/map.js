/* The storyboard map. One line per lesson: id | name | standards | the mistaken idea | 3 skills (id ; name ; I can).
   The app reads this file, so the storyboard and the build cannot drift apart. */
const MAP_LEVELS = [
  { n: 3, name: 'The Feed Store', sub: 'Decimals', gr: 'Grades 4 to 6', line: 'Prices and pounds are full of decimals. A dollar is 1 whole, a dime is a tenth, a penny is a hundredth.' },
  { n: 4, name: 'The Garden Stand', sub: 'Ratios and percents', gr: 'Grades 6 and 7', line: 'Mixing, pricing and marking things down. Two amounts that change together.' },
  { n: 5, name: 'The Creek', sub: 'Order of operations and negative numbers', gr: 'Grades 5 to 7', line: 'Water goes above the mark and below it. Numbers keep going on the other side of zero.' },
  { n: 6, name: 'The Scale House', sub: 'Expressions and equations', gr: 'Grades 6 to 8', line: 'An equation is a scale that balances. Do the same thing to both sides and it stays level.' },
  { n: 7, name: 'The Fence Line', sub: 'Shapes, angles and space', gr: 'Grades 4 to 8', line: 'Go around it, cover it or fill it. Those are three different questions.' },
  { n: 8, name: 'The County Fair', sub: 'Data and chance', gr: 'Grades 6 to 8', line: 'What is typical, how spread out is it, and how likely is it?' },
  { n: 9, name: 'The Long Road', sub: 'Lines and functions', gr: 'Grades 7 and 8', line: 'When something changes at a steady pace, it draws a straight line.' },
  { n: 10, name: 'The Barn Raising', sub: 'Powers, roots and right triangles', gr: 'Grade 8', line: 'Big numbers, square corners and the shortest way across.' }
];
const MAP = {};
const L = (lv, s) => s.trim().split('\n').forEach(r => { const [id, name, std, trap, ...sk] = r.split('|').map(x => x.trim()); MAP[id] = { id, lv, name, std: std.split(' '), trap, skills: sk.map(x => x.split(';').map(y => y.trim())) }; });
L(1, `
bignum | Compare and round big numbers | 4.NBT.A.2 4.NBT.A.3 | The number that starts with the bigger digit is bigger. | math.whole.compare ; Compare ; I can tell which big number is bigger. | math.whole.round ; Round ; I can round a number to any place. | math.whole.round-back ; Which one rounds to it? ; I can find the numbers that round to the one I'm given.
facts | Quick facts | 3.OA.C.7 3.OA.B.5 | If I forgot it, I can't get it. | math.facts.friendly ; Twos, fives and tens ; I know my 2s, 5s and 10s quickly. | math.facts.neighbors ; Threes, fours and nines ; I can use a fact I know to get 3s, 4s and 9s. | math.facts.tough ; The tough ones ; I know the 6s, 7s and 8s.
longer | Three and four digits | 4.NBT.B.5 5.NBT.B.5 4.NBT.B.6 | Skip the zero, it doesn't do anything. | math.multiply.by-one-digit ; Times one digit ; I can multiply a big number by one digit. | math.multiply.by-two-digits ; Times two digits ; I can multiply a big number by two digits. | math.divide.by-one-digit ; Long division ; I can divide a big number by one digit.
`);
L(2, `
fracstory | Fraction stories | 4.NF.B.3 5.NF.A.2 5.NF.B.6 | A fraction in the story means multiply. | math.fraction.story-add ; Put together or take away ; I can solve a story that adds or subtracts fractions. | math.fraction.story-of ; Part of an amount ; I can solve a story that takes a fraction of something. | math.fraction.story-pick ; Pick the operation ; I can tell which operation a fraction story needs.
`);
L(3, `
decimals | What a decimal says | 4.NF.C.5 4.NF.C.6 5.NBT.A.3 | 0.7 and 0.07 are about the same. | math.decimal.name ; Name it ; I can write tenths, hundredths and thousandths as decimals. | math.decimal.digit ; Digit value ; I can say what a digit is worth after the decimal point. | math.decimal.build ; Build it ; I can build a decimal from its parts.
decbig | Which decimal is bigger? | 4.NF.C.7 5.NBT.A.3 | More digits means a bigger number. | math.decimal.compare ; Compare ; I can tell which decimal is bigger. | math.decimal.equal ; Same amount ; I can tell when two decimals are the same amount. | math.decimal.line ; Find the spot ; I can find a decimal on a number line.
decround | Round decimals | 5.NBT.A.4 | Change the digit, then keep the rest. | math.decimal.round-whole ; To the nearest whole ; I can round a decimal to the nearest whole number. | math.decimal.round-place ; To a decimal place ; I can round to the nearest tenth or hundredth. | math.decimal.estimate ; About how much? ; I can estimate with decimals.
decadd | Add and subtract decimals | 5.NBT.B.7 6.NS.B.3 | Line up the last digits. | math.decimal.add ; Add ; I can add decimals by matching up the places. | math.decimal.subtract ; Subtract ; I can subtract decimals, even from a whole number. | math.decimal.money ; Make change ; I can work out totals and change.
decten | Times and divided by ten | 5.NBT.A.1 5.NBT.A.2 5.MD.A.1 | Times ten means put a zero on the end. | math.decimal.times-ten ; Times 10, 100, 1,000 ; I can multiply a decimal by 10, 100 or 1,000. | math.decimal.divide-ten ; Divided by 10, 100, 1,000 ; I can divide by 10, 100 or 1,000. | math.decimal.metric ; Metric units ; I can switch between metric units.
decmult | Multiply decimals | 5.NBT.B.7 6.NS.B.3 | Line up the points, just like adding. | math.decimal.times-whole ; Decimal times whole ; I can multiply a decimal by a whole number. | math.decimal.times ; Decimal times decimal ; I can multiply two decimals. | math.decimal.place-point ; Where does the point go? ; I can place the decimal point by estimating.
decdiv | Divide decimals | 5.NBT.B.7 6.NS.B.3 | Dividing always gives a smaller number. | math.decimal.divide-whole ; Split a decimal ; I can divide a decimal by a whole number. | math.decimal.divide ; Divide by a decimal ; I can divide by a decimal. | math.decimal.no-remainder ; Keep going ; I can turn a leftover into a decimal.
`);
L(4, `
ratio | What a ratio says | 6.RP.A.1 | The order doesn't matter. | math.ratio.write ; Write it in order ; I can write a ratio in the order the question asks. | math.ratio.part-whole ; Part or whole? ; I can tell part to part from part to whole. | math.ratio.simplify ; For every ; I can say a ratio with smaller numbers.
ratiotable | Ratio tables | 6.RP.A.3 | Add the same amount to both. | math.ratio.table ; Fill the table ; I can fill in a missing number in a ratio table. | math.ratio.missing ; Solve it ; I can solve a ratio problem with a missing number. | math.ratio.compare ; Compare two mixes ; I can tell which mix is stronger.
rate | For one | 6.RP.A.2 6.RP.A.3 7.RP.A.1 | The bigger pack is always the better buy. | math.rate.unit ; Find the unit rate ; I can find how much for one. | math.rate.use ; Use the rate ; I can use a rate to find an amount or a time. | math.rate.better-buy ; Better buy ; I can tell which price is the better deal.
units | Change the units | 4.MD.A.1 5.MD.A.1 6.RP.A.3 | Smaller unit, smaller number. | math.units.to-smaller ; Into smaller units ; I can change a big unit into smaller ones. | math.units.to-bigger ; Into bigger units ; I can change small units into bigger ones. | math.units.rates ; Change a rate ; I can change the units in a rate.
percent | What a percent is | 6.RP.A.3 | 5% is 0.5. | math.percent.name ; Out of 100 ; I can read a percent as a number out of 100. | math.percent.decimal ; Percent and decimal ; I can switch between a percent and a decimal. | math.percent.fraction ; Percent and fraction ; I can switch between a percent and a fraction.
percentof | Percent of a number | 6.RP.A.3 7.RP.A.3 | 20% of anything is 20. | math.percent.of ; Find the part ; I can find a percent of a number. | math.percent.which ; Find the percent ; I can find what percent one number is of another. | math.percent.whole ; Find the whole ; I can find the whole when I know a part and its percent.
change | Percent up, percent down | 7.RP.A.3 | Up 20% then down 20% gets you back. | math.percent.off ; Discounts ; I can find a sale price. | math.percent.on-top ; Tax and tip ; I can add a tax or a tip. | math.percent.change ; Percent change ; I can find the percent something went up or down.
`);
L(5, `
order | Which part goes first? | 5.OA.A.1 6.EE.A.1 | Always work left to right. | math.order.times-first ; Times before plus ; I can work out an expression in the right order. | math.order.parentheses ; Parentheses ; I can use parentheses to change what goes first. | math.order.powers ; Squares and cubes ; I can work out an expression that has an exponent.
below | Below zero | 6.NS.C.5 6.NS.C.6 | Numbers stop at zero. | math.integer.line ; Read the line ; I can read and place negative numbers on a number line. | math.integer.opposite ; Opposites ; I can find the opposite of a number. | math.integer.story ; What does it mean? ; I can use a negative number to describe something real.
intcompare | Compare negative numbers | 6.NS.C.7 | −8 is bigger than −3 because 8 is bigger than 3. | math.integer.compare ; Compare ; I can tell which number is greater, even below zero. | math.integer.absolute ; How far from zero? ; I can find the absolute value of a number. | math.integer.order ; Put them in order ; I can put positive and negative numbers in order.
plane | The coordinate plane | 5.G.A.1 6.NS.C.6 6.NS.C.8 | Go up first, then over. | math.plane.read ; Read a point ; I can say where a point is. | math.plane.plot ; Plot a point ; I can put a point where it goes. | math.plane.distance ; How far apart? ; I can find how far apart two points are when they line up.
addneg | Add with negatives | 7.NS.A.1 | Add the numbers, then guess the sign. | math.integer.add-same ; Same sign ; I can add two negative numbers. | math.integer.add-mixed ; Different signs ; I can add a positive and a negative. | math.integer.add-story ; Add in a story ; I can use negatives to follow what happens in a story.
subneg | Subtract with negatives | 7.NS.A.1 | Two minus signs always make a plus. | math.integer.subtract ; Go below zero ; I can subtract a bigger number from a smaller one. | math.integer.subtract-negative ; Take away a negative ; I can subtract a negative number. | math.integer.difference ; How far apart? ; I can find the distance between two numbers on the line.
mulneg | Multiply and divide with negatives | 7.NS.A.2 | A negative and a negative always make a negative. | math.integer.multiply ; Multiply ; I can multiply with negative numbers. | math.integer.divide ; Divide ; I can divide with negative numbers. | math.integer.sign ; Just the sign ; I can tell if an answer is positive or negative before I work it out.
`);
L(6, `
letters | What the letter means | 6.EE.A.2 6.EE.B.6 | When x is 4, 3x is 34. | math.expr.evaluate ; Plug it in ; I can find what an expression is worth when I know the letter. | math.expr.write ; Write it ; I can turn words into an expression. | math.expr.parts ; Name the parts ; I can name the terms and the coefficient.
like | Clean it up | 6.EE.A.3 6.EE.A.4 7.EE.A.1 | 3x + 2 is 5x. | math.expr.combine ; Like terms ; I can combine like terms. | math.expr.distribute ; Share it out ; I can multiply everything inside the parentheses. | math.expr.equivalent ; Same expression? ; I can tell when two expressions always match.
onestep | One-step equations | 6.EE.B.5 6.EE.B.7 | The equal sign means "here comes the answer." | math.equation.check ; Does it work? ; I can check if a number makes an equation true. | math.equation.add-subtract ; Undo plus or minus ; I can undo adding or subtracting. | math.equation.times-divide ; Undo times or divide ; I can undo multiplying or dividing.
twostep | Two-step equations | 7.EE.B.4 | Divide first, but only one of the numbers. | math.equation.first-move ; What's the first move? ; I can choose a good first move. | math.equation.two-step ; Two steps ; I can solve an equation that takes two steps. | math.equation.parentheses ; With parentheses ; I can solve an equation with parentheses.
bothsides | Letters on both sides | 8.EE.C.7 | Move it over and keep the same sign. | math.equation.both-sides ; Get the letters together ; I can solve an equation with the letter on both sides. | math.equation.how-many ; One, none or all? ; I can tell if an equation has one answer, no answer or every number. | math.equation.longer ; Longer ones ; I can clean up an equation first and then solve it.
inequal | More than, less than | 6.EE.B.8 7.EE.B.4 | There is only one answer. | math.inequality.graph ; Read the picture ; I can match an inequality to its number line. | math.inequality.solve ; Solve it ; I can solve an inequality. | math.inequality.flip ; When it flips ; I know when the sign turns around.
storyeq | Stories into equations | 6.EE.B.7 7.EE.B.3 7.EE.B.4 | Write the numbers in the order I read them. | math.equation.write ; Write the equation ; I can write an equation that matches a story. | math.equation.solve-story ; Solve the story ; I can solve a story with an equation. | math.inequality.story ; At least, at most ; I can pick the inequality that fits a story.
`);
L(7, `
fence | Around it or across it? | 4.MD.A.3 | Same perimeter means same area. | math.area.perimeter ; Perimeter ; I can find the distance around a rectangle. | math.area.rectangle ; Area ; I can find how much space a rectangle covers. | math.area.missing-side ; Missing side ; I can find a side when I know the area or the perimeter.
triarea | Triangles and slanted shapes | 6.G.A.1 7.G.B.6 | Use the slanted side as the height. | math.area.parallelogram ; Parallelograms ; I can find the area of a parallelogram. | math.area.triangle ; Triangles ; I can find the area of a triangle. | math.area.pieces ; Shapes in pieces ; I can find an area by cutting a shape into parts.
angles | Angles | 4.MD.C.5 4.MD.C.6 4.MD.C.7 4.G.A.1 | Longer sides make a bigger angle. | math.angle.kind ; Name the angle ; I can tell acute, right and obtuse angles apart. | math.angle.measure ; Read the degrees ; I can read an angle on a protractor. | math.angle.add ; Angles add up ; I can find a missing part of an angle.
anglefacts | Find the missing angle | 7.G.B.5 8.G.A.5 | If it looks the same, it is the same. | math.angle.straight ; On a line ; I can find a missing angle on a straight line. | math.angle.crossing ; Where lines cross ; I can find the angles where two lines cross. | math.angle.triangle ; In a triangle ; I can find the third angle of a triangle.
circles | Circles | 7.G.B.4 | Area uses the distance all the way across. | math.circle.parts ; Radius and diameter ; I can go between radius and diameter. | math.circle.around ; Around a circle ; I can find the circumference of a circle. | math.circle.area ; Inside a circle ; I can find the area of a circle.
volume | Fill it or cover it | 5.MD.C.5 6.G.A.4 8.G.C.9 | Volume and surface area are the same thing. | math.volume.box ; Fill a box ; I can find the volume of a box. | math.volume.wrap ; Wrap a box ; I can find the surface area of a box. | math.volume.cylinder ; Fill a cylinder ; I can find the volume of a cylinder.
scale | Scale drawings | 7.G.A.1 8.G.A.4 | Twice as long means twice the area. | math.scale.real ; Drawing to real ; I can find a real length from a drawing. | math.scale.similar ; Same shape, new size ; I can find a missing side in a matching shape. | math.scale.area ; What happens to area? ; I can tell what scaling does to area.
`);
L(8, `
graphs | Read the graph | 3.MD.B.3 6.SP.B.4 | The taller bar is always a lot more. | math.data.bars ; Bar graphs ; I can read a bar graph and compare the bars. | math.data.dots ; Dot plots ; I can read a dot plot. | math.data.tricky ; Is it fooling me? ; I can spot a graph that makes a difference look bigger.
center | What's typical? | 6.SP.A.3 6.SP.B.5 | The median is the middle of the list as it's written. | math.data.mean ; Mean ; I can find the mean by evening things out. | math.data.median ; Median ; I can find the median. | math.data.which-center ; Which one fits? ; I can choose the mean or the median.
spread | How spread out? | 6.SP.A.2 6.SP.A.3 6.SP.B.5 | Same mean means the same data. | math.data.range ; Range ; I can find the range. | math.data.box-plot ; Box plots ; I can read a box plot. | math.data.outlier ; One odd number ; I can tell what one very different number does.
sample | Ask some, learn about all | 7.SP.A.1 7.SP.A.2 | Asking more people always fixes it. | math.data.fair-sample ; Is it fair? ; I can tell if a sample is fair. | math.data.scale-up ; Scale it up ; I can use a sample to estimate the whole group. | math.data.sample-percent ; Share of the sample ; I can turn a sample into a percent.
chance | How likely? | 7.SP.C.5 7.SP.C.6 7.SP.C.7 | It's due to happen. | math.chance.likely ; How likely? ; I can put a chance between 0 and 1. | math.chance.fraction ; Write the chance ; I can write a chance as a fraction. | math.chance.expect ; About how many? ; I can predict about how often something happens.
twothings | Two things at once | 7.SP.C.8 | Add the two chances. | math.chance.outcomes ; Count the ways ; I can count all the ways two things can turn out. | math.chance.both ; Both happen ; I can find the chance that two things both happen. | math.chance.not ; It doesn't happen ; I can find the chance that something doesn't happen.
scatter | Do they go together? | 8.SP.A.1 8.SP.A.2 8.SP.A.4 | If they go together, one causes the other. | math.data.trend ; See the pattern ; I can describe the pattern in a scatter plot. | math.data.fit-line ; Use the line ; I can use a line of fit to predict. | math.data.two-way ; Two-way tables ; I can read a two-way table.
`);
L(9, `
steady | A steady pace | 7.RP.A.2 8.EE.B.5 | Any straight line is proportional. | math.line.constant ; Find the constant ; I can find the steady rate in a table or a graph. | math.line.proportional ; Is it proportional? ; I can tell if two amounts are proportional. | math.line.write ; Write it ; I can write y = kx for a steady rate.
slope | How steep? | 8.EE.B.5 8.EE.B.6 | Slope is over, then up. | math.slope.graph ; From a graph ; I can find the slope of a line on a graph. | math.slope.points ; From two points ; I can find the slope from two points. | math.slope.kind ; Up, down or flat ; I can tell what kind of slope a line has.
rules | What's the rule? | 8.F.A.1 8.F.A.3 | The rule only has to work once. | math.function.output ; Use the rule ; I can find the output of a function. | math.function.find-rule ; Find the rule ; I can find the rule for a table. | math.function.is-it ; Is it a function? ; I can tell if a table shows a function.
lineeq | Start and step | 8.EE.B.6 8.F.B.4 | The first number is always the start. | math.line.start ; Slope and start ; I can read the slope and the start from an equation. | math.line.from-graph ; From a graph ; I can write the equation of a line from its graph. | math.line.from-story ; From a story ; I can write an equation for something that starts and then grows.
grow | Compare what grows | 8.F.A.2 8.F.A.3 8.F.B.5 | The one that starts higher grows faster. | math.function.faster ; Which grows faster? ; I can compare two functions shown in different ways. | math.function.linear ; Straight or not? ; I can tell if a function is linear. | math.function.story ; Tell the story ; I can match a graph to what happened.
cross | Where lines meet | 8.EE.C.8 | An answer only has to fit one equation. | math.system.check ; Does it fit both? ; I can check if a point fits two equations. | math.system.graph ; Read the crossing ; I can find where two lines cross on a graph. | math.system.solve ; Solve it ; I can solve two equations together.
`);
L(10, `
powers | Exponent rules | 8.EE.A.1 | 2<sup>3</sup> is 6. | math.power.meaning ; What it means ; I can work out a power. | math.power.rules ; Combine powers ; I can multiply and divide powers with the same base. | math.power.zero ; Zero and negative ; I can use zero and negative exponents.
sci | Very big, very small | 8.EE.A.3 8.EE.A.4 | A negative exponent makes a negative number. | math.power.sci-write ; Write it short ; I can write a number in scientific notation. | math.power.sci-read ; Write it out ; I can turn scientific notation into a regular number. | math.power.sci-compare ; How many times? ; I can compare numbers in scientific notation.
roots | Roots | 8.EE.A.2 | The square root of 16 is 8. | math.root.square ; Square roots ; I can find a square root. | math.root.cube ; Cube roots ; I can find a cube root. | math.root.solve ; Solve with a root ; I can solve x<sup>2</sup> = a number.
between | Roots that don't come out even | 8.NS.A.1 8.NS.A.2 | A decimal that goes on forever can't be a fraction. | math.root.between ; Between which two? ; I can tell which whole numbers a root is between. | math.root.closest ; Get closer ; I can estimate a root to the nearest tenth. | math.number.rational ; Rational or not? ; I can tell if a number is rational.
pythag | The right triangle rule | 8.G.B.7 | Add the two sides. | math.triangle.long-side ; Find the long side ; I can find the hypotenuse. | math.triangle.short-side ; Find a short side ; I can find a missing leg. | math.triangle.story ; In real life ; I can use the rule to solve a real problem.
square | Is it square? | 8.G.B.6 8.G.B.8 | It works for every triangle. | math.triangle.squares ; Squares on the sides ; I can use the areas of the squares. | math.triangle.is-right ; Is it a right triangle? ; I can check for a square corner without measuring the angle. | math.triangle.distance ; Straight across ; I can find the distance between two points.
moves | Slide, flip, turn | 8.G.A.1 8.G.A.3 8.G.A.4 | Flipping over the up-and-down axis changes y. | math.move.slide ; Slide ; I can find a point after a slide. | math.move.flip ; Flip ; I can find a point after a flip. | math.move.turn ; Turn or stretch ; I can find a point after a turn or a stretch.
`);

/* What each lesson teaches, in a teacher's words (AA-281). Teacher screens show this first and the lesson's own name second.
   all.js puts it on the lesson as `topic`; npm run build:math-lessons carries it to the dashboard and Insider. */
const LESSON_TOPICS = {
  place: 'Place value',
  bignum: 'Comparing and rounding whole numbers',
  addsub: 'Adding and subtracting whole numbers with regrouping',
  multiply: 'Meaning of multiplication: equal groups and times as many',
  facts: 'Multiplication facts',
  divide: 'Meaning of division, with remainders',
  bigger: 'Multiplying and dividing larger numbers in parts, and estimating',
  longer: 'Multiplying by one and two digits, and long division',
  factors: 'Factor pairs, multiples and prime numbers',
  which: 'Choosing the operation in word problems, including two-step',
  number: 'Fractions as numbers, including greater than 1',
  sharing: 'Fractions as division',
  same: 'Equivalent fractions and simplest form',
  compare: 'Comparing fractions',
  addfrac: 'Adding and subtracting fractions, like and unlike denominators',
  multfrac: 'Multiplying fractions',
  divfrac: 'Dividing fractions',
  fracstory: 'Fraction word problems',
  decimals: 'Decimal place value',
  decbig: 'Comparing decimals',
  decround: 'Rounding and estimating with decimals',
  decadd: 'Adding and subtracting decimals and money',
  decten: 'Multiplying and dividing by powers of ten, and metric units',
  decmult: 'Multiplying decimals',
  decdiv: 'Dividing decimals',
  ratio: 'Writing and reading ratios',
  ratiotable: 'Equivalent ratios and ratio tables',
  rate: 'Unit rates and better buys',
  units: 'Converting units and rates',
  percent: 'Percents as fractions and decimals',
  percentof: 'Finding the part, percent or whole',
  change: 'Discount, tax, tip and percent change',
  order: 'Order of operations, with squares and cubes',
  below: 'Negative numbers and opposites on a number line',
  intcompare: 'Comparing negative numbers and absolute value',
  plane: 'Plotting points and finding distance on the coordinate plane',
  addneg: 'Adding positive and negative numbers',
  subneg: 'Subtracting positive and negative numbers',
  mulneg: 'Multiplying and dividing positive and negative numbers',
  letters: 'Variables, and writing and evaluating expressions',
  like: 'Combining like terms and the distributive property',
  onestep: 'One-step equations',
  twostep: 'Two-step equations, including parentheses',
  bothsides: 'Equations with variables on both sides',
  inequal: 'Graphing and solving inequalities',
  storyeq: 'Writing equations and inequalities from word problems',
  fence: 'Area and perimeter',
  triarea: 'Area of triangles, parallelograms and combined shapes',
  angles: 'Naming, measuring and adding angles',
  anglefacts: 'Missing angles: lines, crossing lines and triangles',
  circles: 'Radius, diameter, circumference and area',
  volume: 'Volume and surface area of boxes, and volume of cylinders',
  scale: 'Scale drawings and similar figures',
  graphs: 'Bar graphs, dot plots and misleading graphs',
  center: 'Mean and median',
  spread: 'Range, box plots and outliers',
  sample: 'Samples and predictions about a population',
  chance: 'Probability of one event',
  twothings: 'Probability of two events',
  scatter: 'Scatter plots, lines of fit and two-way tables',
  steady: 'Proportional relationships and y = kx',
  slope: 'Slope from a graph and from two points',
  rules: 'Functions and function rules',
  lineeq: 'Slope-intercept form, y = mx + b',
  grow: 'Comparing functions, linear and nonlinear',
  cross: 'Systems of two linear equations',
  powers: 'Exponent rules, zero and negative exponents',
  sci: 'Scientific notation',
  roots: 'Square roots and cube roots',
  between: 'Estimating roots, and irrational numbers',
  pythag: 'Using the Pythagorean theorem',
  square: 'Testing for a right triangle, and distance between points',
  moves: 'Translations, reflections, rotations and dilations'
};
if (typeof module !== 'undefined') module.exports = { MAP, MAP_LEVELS, LESSON_TOPICS };
