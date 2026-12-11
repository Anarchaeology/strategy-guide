"""The book's table of contents, typed by hand: what the sidebar lists (tools/build.py) and what the three contents
pages are set right from (tools/words.py).
"""

# The book's own table of contents (pages iii to v), each line with the page its heading is on. Depth 0 is a section,
# 1 a chapter, 2 and 3 the headings under it. Sections and chapters point at their opening pages. Four lines differ from
# the printed list, which is kept as printed further down (PRINTED_TITLE, PRINTED_NUMBER): it gives Armor as 187, and
# the heading is on 184; Monster Stats as 187, the chapter's opening page, where its text starts on 188; the Appendix
# as 248, its first page of entries, where it opens on 247; and it spells Enforcer "Enforcerer".
TOC = [
    (0, "Introduction", "vi"),
    (0, "Section 1: Arrival", 7),
    (1, "Chapter 1: Getting Started", 9),
    (2, "The Conflict", 10), (3, "OMNI-Tek", 11), (3, "The Clans", 12), (3, "Neutrals", 13),
    (3, "Servers and Connections", 15),
    (2, "What to Do First", 17), (2, "What to Do Next", 20),
    (2, "Using Your Action Bar", 22), (3, "Organizing the Action Bar", 23),
    (2, "In-Game Help", 24),
    (1, "Chapter 2: Creating Your Character", 27),
    (2, "Breed", 29), (3, "Homo Solitus", 30), (3, "Homo Atrox", 31), (3, "Homo Nano", 32), (3, "Homo Opifex", 33),
    (2, "Profession", 34), (3, "Starting Skill Values by Breed", 36), (3, "Skill Cost Inflation", 37),
    (3, "Adventurer", 38), (3, "Agent", 40), (3, "Bureaucrat", 42), (3, "Doctor", 44), (3, "Enforcer", 46),
    (3, "Engineer", 48), (3, "Fixer", 50), (3, "Martial Artist", 52), (3, "Meta-Physicist", 54),
    (3, "Nano-Technician", 56), (3, "Soldier", 58), (3, "Trader", 60),
    (2, "Skills", 62), (3, "Abilities", 62), (3, "Body Skills", 64), (3, "Melee Skills", 65),
    (3, "Miscellaneous Weapons Skills", 66), (3, "Ranged Skills", 66), (3, "Speed Skills", 68),
    (3, "Protection Skills", 69), (3, "Trade & Repair Skills", 70), (3, "Nano & Aiding Skills", 71),
    (3, "Spying Skills", 73), (3, "Navigation Skills", 73),
    (2, "Character Creation in Action", 74),
    (0, "Section 2: Surviving Rubi-Ka", 75),
    (1, "Chapter 3: Strategy", 77),
    (2, "Combat", 78), (3, "Combat Mechanics", 78), (3, "Tactical Advice", 79),
    (2, "Group Tactics", 83), (3, "Why Group?", 83), (3, "The Hunting Party", 85),
    (3, "General Advice for Grouping", 93),
    (2, "Soloing", 96), (3, "Why Solo?", 96),
    (2, "Healing and Dying", 97), (3, "Healing Mechanics", 97), (3, "Med School", 98),
    (3, "The Mechanics of Dying", 99),
    (2, "Hints and Tips", 101), (3, "For Newbies", 101), (3, "Missions", 103), (3, "Exploring", 104),
    (3, "Equipment", 105), (3, "Contingencies", 106), (3, "Interface Shortcuts", 107),
    (1, "Chapter 4: Roleplaying", 109),
    (2, "Courtesy", 110), (3, "More on Courtesy", 111), (3, "Combat Etiquette", 112),
    (2, "Roleplaying Your Character", 113),
    (2, "Scripts for Beginners", 114), (3, "Creating the Script File", 115), (3, "Running the Script", 115),
    (3, "Composing Your Script", 116),
    (2, "Macros for Beginners", 118),
    (2, "Player vs. Player", 120), (3, "Arenas", 121),
    (2, "Player Organizations", 122),
    (0, "Section 3: Rubi-Ka Revealed", 123),
    (1, "Chapter 5: Nano-Tech", 125),
    (2, "Nano-Tech", 126), (2, "All Nano Formulas Through Level Thirty", 128),
    (2, "All Nano Formulas Names and Levels", 153), (2, "Nanos in a Bottle", 161),
    (1, "Chapter 6: Equipment", 165),
    (2, "Weapons", 166), (2, "General, Faction-Based Startup Inventory", 175), (2, "Vehicles", 178),
    (2, "Implants", 179), (2, "Armor", 184),
    (1, "Chapter 7: Mutants, Monsters, and More", 187),
    (2, "Monster Stats", 188), (2, "Monster Cross-Reference", 194),
    (1, "Chapter 8: Missions", 199),
    (2, "The Mission Booth", 200), (2, "Finding Missions, Inside the Mission", 201), (2, "Mission Combat", 203),
    (1, "Chapter 9: Regions of Rubi-Ka", 205),
    (2, "The Grid Maps", 207), (2, "Playfield Maps", 207), (2, "Aegean", 212), (2, "Athen Shire", 214),
    (2, "Clondyke", 216), (2, "4 Holes", 218), (2, "Galway County", 219), (2, "Lush Fields", 222),
    (2, "Newland", 224), (2, "Omni Forest", 227), (2, "Stret West Bank", 230), (2, "Tir County", 232),
    (2, "Varmint Woods", 236),
    (1, "Chapter 10: Cities", 239),
    (2, "Newland—West", 240), (2, "Newland—East, Clan Backyard Area", 241), (2, "City of Tir", 242),
    (2, "OMNI-1—Omni Trade", 244), (2, "OMNI-1—Central Plaza", 246),
    (0, "Appendix: Glossary", 247),
]

# The pictures of the book's own contents pages (iii, iv and v), whose rows are these entries in this order.
CONTENTS_PICTURES = ("004", "005", "006")

# Where the printed list differs from the entries above. Its sections and chapters carry no page number, except the
# Introduction and the Appendix; three of its numbers are other pages than the entries point at; and it has a slip in
# the spelling of Enforcer.
PRINTED_TITLE = {"Enforcer": "Enforcerer"}
PRINTED_NUMBER = {"Introduction": "vi", "Appendix: Glossary": "248", "Armor": "187", "Monster Stats": "187"}


def printed(depth, title, page):
    """An entry as its row is printed: its words, and its page number or None."""
    text = PRINTED_TITLE.get(title, title)
    if text.startswith("Chapter "):
        text = text.replace(":", "", 1)   # "Chapter 1 \u2014 Getting Started": a dash there, which is no word
    number = PRINTED_NUMBER.get(title, None if depth < 2 else str(page))
    return text.split(), number
