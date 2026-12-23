"use strict";
// Spectrum cards. Each entry is "Left idea|Right idea".
// Cards in the game are two-sided, so every draw uses two of these.
const SPECTRA = [
  "Cold|Hot", "Underrated|Overrated", "Useless in an emergency|Useful in an emergency", "Rough|Smooth", "Boring hobby|Exciting hobby",
  "Quiet place|Loud place", "Waste of money|Worth every penny", "Feels dangerous|Is dangerous", "Ugly animal|Beautiful animal", "Dry food|Wet food",
  "Normal|Weird", "Slow|Fast", "Weak smell|Strong smell", "Soft|Hard", "Will be gone in 10 years|Will outlive us all",
  "Unhealthy|Healthy", "Sweet|Sour", "Tiny|Enormous", "Easy to learn|Hard to learn", "Messy to eat|Clean to eat",
  "Rare|Common", "Light|Heavy", "Niche|Mainstream", "Hated|Loved", "Round|Pointy",
  "Sad song|Happy song", "Job for an introvert|Job for an extrovert", "Casual|Formal", "Takes no effort|Takes huge effort", "Cute|Terrifying",
  "For kids|For adults", "Out of style|In style", "Forgettable|Unforgettable", "Makes you sleepy|Wakes you up", "Natural|Artificial",
  "Bad pet|Great pet", "Bland|Spicy", "Petty crime|Serious crime", "Villain|Hero", "Terrible gift|Perfect gift",
  "Bad habit|Good habit", "Silly|Serious", "Morning activity|Night activity", "Winter|Summer", "Wrong on a pizza|Right on a pizza",
  "Fantasy|Sci-fi", "Keep it private|Tell everyone", "Dull job|Dream job", "Pure luck|Pure skill", "Breakfast food|Dinner food",
  "Trash|Treasure", "Too short|Too long", "Ancient|Futuristic", "Prey|Predator", "Relaxing|Stressful",
  "Bad superpower|Amazing superpower", "Easy to spell|Hard to spell", "Better alone|Better in a group", "Plain|Fancy", "Rude|Polite",
  "Cringe|Cool", "Snack|Meal", "Blunt|Sharp", "Indoors|Outdoors", "Harmless|Deadly",
  "Bad first date|Great first date", "Disgusting|Delicious", "Secret|Famous", "Temporary|Permanent", "Unlucky|Lucky",
  "Guilty pleasure|Proudly enjoyed", "Bad movie|Great movie", "Not a sport|Definitely a sport", "Not a sandwich|Definitely a sandwich", "Hard to pronounce|Easy to pronounce",
  "Cheap|Expensive", "Dog person|Cat person", "City|Countryside", "Low quality|High quality", "Good advice|Terrible advice",
  "Bad roommate|Ideal roommate", "Unethical|Ethical", "Needs an apology|Needs a thank you", "Inflexible|Flexible", "Straight|Curvy",
  "Dark|Bright", "Book was better|Film was better", "Nobody owns one|Everyone owns one", "Hard to find|Hard to miss", "Unpopular opinion|Popular opinion",
  "Old-fashioned|Modern", "Bad thing to shout|Good thing to shout", "Low stakes|High stakes", "Quick chore|Endless chore", "Boring superhero|Epic superhero",
  "Bad smell|Lovely smell", "Awkward silence|Comfortable silence", "Unnecessary|Essential", "Worst day of the year|Best day of the year", "Overpriced|Bargain"
];
