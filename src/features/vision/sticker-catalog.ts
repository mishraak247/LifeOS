export const stickerGroups = {
  'Symbols': [
    ['★','Star'], ['♥','Heart'], ['✿','Flower'], ['✦','Sparkle'], ['☀','Sun'], ['☾','Moon'], ['✓','Check'],
    ['✧','Small sparkle'], ['✶','Sunburst'], ['❋','Blossom'], ['♡','Outline heart'], ['☁','Cloud'],
  ],
  'Nature': [
    ['🌱','Seedling'], ['🌿','Herb'], ['🌷','Tulip'], ['🌻','Sunflower'], ['🌸','Cherry blossom'], ['🍀','Clover'],
    ['🦋','Butterfly'], ['🐚','Shell'], ['🌈','Rainbow'], ['🌊','Wave'], ['🏔️','Mountain'], ['🌙','Crescent moon'],
  ],
  'Daily life': [
    ['📚','Books'], ['✏️','Pencil'], ['🎨','Art palette'], ['📷','Camera'], ['🎧','Headphones'], ['💻','Laptop'],
    ['☕','Coffee'], ['🍵','Tea'], ['🪴','Potted plant'], ['🗓️','Calendar'], ['🕯️','Candle'], ['🏡','Home'],
  ],
  'Goals and travel': [
    ['🎯','Target'], ['🏆','Trophy'], ['🎓','Graduation'], ['💡','Idea'], ['🔑','Key'], ['🚀','Rocket'],
    ['✈️','Airplane'], ['🧳','Luggage'], ['🗺️','Map'], ['⛺','Camping'], ['🚲','Bicycle'], ['⭐','Gold star'],
  ],
  'Food and wellness': [
    ['🍓','Strawberry'], ['🍋','Lemon'], ['🥑','Avocado'], ['🥗','Salad'], ['💧','Water'], ['🍎','Apple'],
    ['🧘','Meditation'], ['🏃','Running'], ['💪','Strength'], ['🌤️','Sunny day'], ['🤍','White heart'], ['✨','Sparkles'],
  ],
} as const
export const stickerChoices = Object.entries(stickerGroups).flatMap(([category,rows])=>rows.map(([value,label])=>({category,value,label})))
export const stickerSymbols = stickerChoices.map(row=>row.value)
export function searchStickers(query:string,category:string) {
  const text=query.trim().toLowerCase()
  return stickerChoices.filter(row=>(category==='All'||row.category===category)&&(!text||(row.label+' '+row.category+' '+row.value).toLowerCase().includes(text)))
}
