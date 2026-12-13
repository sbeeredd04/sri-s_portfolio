// World metres, Y up, boardwalk along the south edge at z = 8.
// Entries are kept open and the terrace continues across both house fronts.
export const neighborhood = {
  bounds: [14, 37, -8, 8],
  blockers: [
    [14, 21.06, -8, 4.87], // café and serving counter
    [14, 14.21, 4.8, 8],
    [14.27, 15.93, 4.95, 6.91], // outside table
    [19.21, 20.89, 4.95, 6.91],
    [21, 31.08, -8, 4.82], // private houses
    [21.75, 23.56, 4.6, 5.96],
    [28.91, 30.52, 4.6, 5.96], // separate planters leave each threshold clear
    [31, 37, -8, -3.76], // reading gallery
    [31, 31.54, -3.91, 6.038],
    [36.64, 37, -3.91, 8],
    [31.32, 32.2, 5.77, 6.07],
    [35.8, 36.83, 5.77, 6.07],
    [35.62, 36.8, -1.97, 3.81], // bench opposite the exhibits
  ],
  stops: [
    {
      id: "coffee",
      title: "Coffee",
      stand: [17.45, 6.72],
      eye: [17.45, 1.63, 6.72],
      target: [17.45, 1.41, 4.07],
    },
    {
      id: "experience",
      title: "Experience",
      stand: [34, 2.42],
      eye: [33.53, 1.6, 2.42],
      target: [31.38, 1.51, 2.42],
    },
    {
      id: "college",
      title: "College",
      stand: [34, -0.34],
      eye: [33.53, 1.6, -0.34],
      target: [31.38, 1.51, -0.34],
    },
    {
      id: "photos",
      title: "Photos",
      stand: [34, -2.05],
      eye: [34, 1.6, -1.99],
      target: [34, 1.52, -3.88],
    },
  ],
};
