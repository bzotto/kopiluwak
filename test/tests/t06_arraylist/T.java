import java.util.ArrayList;
import java.util.List;
public class T {
    public static void main(String[] args) {
        List<Integer> nums = new ArrayList<Integer>();
        nums.add(10);
        nums.add(20);
        nums.add(1, 15);
        System.out.println(nums.size());
        System.out.println(nums.get(1));
        nums.set(0, 5);
        System.out.println(nums.get(0));
        int removed = nums.remove(2);
        System.out.println(removed);
        int sum = 0;
        for (int n : nums) { sum += n; }
        System.out.println(sum);
        ArrayList<String> words = new ArrayList<>();
        words.add("b");
        words.add("a");
        words.add("c");
        String join = "";
        for (String w : words) { join += w; }
        System.out.println(join);
        System.out.println(words.size());
        ArrayList<Double> ds = new ArrayList<>();
        ds.add(1.5);
        ds.add(2.25);
        double dsum = 0.0;
        for (double d : ds) { dsum += d; }
        System.out.println(dsum);
    }
}
