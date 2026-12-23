"use strict";
// Wavelength spectrum cards: each entry is "Left concept|Right concept".
const SPECTRA = [
  "Cold|Hot", "Bad|Good", "Underrated|Overrated", "Useless|Useful", "Rough|Smooth",
  "Boring|Exciting", "Quiet|Loud", "Cheap|Expensive", "Dangerous|Safe", "Ugly|Beautiful",
  "Dry|Wet", "Weird|Normal", "Slow|Fast", "Weak|Strong", "Soft|Hard",
  "Old|New", "Healthy|Unhealthy", "Sweet|Sour", "Small|Huge", "Easy|Difficult",
  "Messy|Tidy", "Rare|Common", "Light|Heavy", "Mainstream|Niche", "Hated|Loved",
  "Round|Pointy", "Sad|Happy", "Introvert|Extrovert", "Casual|Formal", "Lazy|Hardworking",
  "Cute|Terrifying", "Childish|Mature", "Fashionable|Outdated", "Forgettable|Memorable", "Sleepy|Energetic",
  "Natural|Artificial", "Wild|Tame", "Bland|Spicy", "Minor Crime|Major Crime", "Hero|Villain",
  "Bad Gift|Good Gift", "Bad Habit|Good Habit", "Silly|Serious", "Sunrise|Sunset", "Winter Activity|Summer Activity",
  "Worst Pizza Topping|Best Pizza Topping", "Fantasy|Reality", "Public|Private", "Ordinary Job|Dream Job", "Needs Luck|Needs Skill",
  "Breakfast Food|Dinner Food", "Trash|Treasure", "Short Movie|Long Movie", "Ancient|Futuristic", "Prey|Predator",
  "Relaxing|Stressful", "Bad Superpower|Good Superpower", "Hard to Spell|Easy to Spell", "Solo Activity|Group Activity", "Overdressed|Underdressed",
  "Plain|Fancy", "Polite|Rude", "Cringe|Cool", "Savory|Sweet", "Dull|Sharp",
  "Low Effort|High Effort", "Mild|Extreme", "Indoors|Outdoors", "Harmless|Harmful", "Nostalgic|Trendy",
  "Gross|Delicious", "Secret|Famous", "Temporary|Permanent", "Awkward|Smooth Talker", "Lucky|Unlucky"
];
