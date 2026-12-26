// Prices are stored in lakh
export const price = (lakh) =>
  lakh == null ? 'Not added yet' : lakh >= 100 ? `₹${lakh / 100} crore` : `₹${lakh} lakh`;
