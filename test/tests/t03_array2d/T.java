public class T {
    public static void main(String[] args) {
        int[][] m = new int[3][4];
        for (int r = 0; r < m.length; r++) {
            for (int c = 0; c < m[0].length; c++) {
                m[r][c] = r * 10 + c;
            }
        }
        System.out.println(m.length);
        System.out.println(m[0].length);
        System.out.println(m[2][3]);
        int[][] init = {{1, 2, 3}, {4, 5, 6}};
        int total = 0;
        for (int[] row : init) {
            for (int v : row) { total += v; }
        }
        System.out.println(total);
        int[] rowRef = init[1];
        System.out.println(rowRef[2]);
        String[][] names = new String[2][2];
        names[0][0] = "a"; names[1][1] = "z";
        System.out.println(names[0][0]);
        System.out.println(names[0][1]);
        double[][] dm = new double[2][3];
        dm[1][2] = 6.25;
        System.out.println(dm[1][2]);
    }
}
