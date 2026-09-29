#a collection of my answers for leetcode questions, for practice and reference

#first question
class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        seen = {}
        for i, num in enumerate(nums):
            target2 = target - num #this is the second number needed
            if target2 in seen:
                return [seen[target2], i] #returns the index of the pre processed number and the current one together
            seen[num] = i #stores the index of the number + the number itself once processed

#second question 2 solutions the second one is the first solution i came up with, the first one is a more efficient solution but its harder to read
class Solution:
    def addTwoNumbers(self, l1: Optional[ListNode], l2: Optional[ListNode]) -> Optional[ListNode]:
        carry = 0
        l3 = ListNode()
        current = l3
        while l1 or l2 or carry:
            val1 = l1.val if l1 else 0
            val2 = l2.val if l2 else 0

            temp = val1 + val2 + carry
            carry = 0

            carry = temp // 10
            temp = temp % 10

            current.next = ListNode(temp)
            current = current.next
            if l1:
                l1 = l1.next
            if l2:
                l2 = l2.next
            print(current)
        return(l3.next)

class Solution:
    def addTwoNumbers(self, l1: Optional[ListNode], l2: Optional[ListNode]) -> Optional[ListNode]:
        carry = 0
        l3 = ListNode()
        current = l3
        while l1 or l2 or carry > 0:
            if l1 == None:
                l1 = ListNode(0)
            if l2 == None:
                l2 = ListNode(0)
            temp = l1.val + l2.val + carry
            carry = 0
            if temp > 9:
                carry = temp // 10
                temp = temp % 10
            current.next = ListNode(temp)
            current = current.next
            l1 = l1.next
            l2 = l2.next
            print(current)
        return(l3.next)

#lengthoflongestSubstring
class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        result = 0
        substringlen = 1
        while substringlen <= len(s):
            found = False
            for i in range(len(s) - substringlen + 1): #how often we can loop through (can be optimized further)
                substring = s[i:substringlen+i] #each substring possible
                if len(substring) == len(set(substring)): #check if there are no duplicates
                    found = True #dont leave yet check larger substrings
                    result = substringlen #this is the highest we found
                    break #we need to check a larger length since we found out we have a substring with no dupes
            if found == False:
                break
            substringlen += 1
        return result

class Solution:
    def findMedianSortedArrays(self, nums1: List[int], nums2: List[int]) -> float:
        merged = sorted(nums1 + nums2)
        if (len(merged)%2==0):
            return((merged[len(merged)//2]+merged[len(merged)//2-1])/2)
        else:
            return(merged[len(merged)//2])

#longest palindrome substring
class Solution:
    def longestPalindrome(self, s: str) -> str:
        found = False #s == s[::-1]
        pal = s[0]
        pallen = 1
        while pallen <= len(s):
            found = False
            for i in range(len(s) - pallen + 1): #loops the number of times we have substrings of this length
                subs = s[i:pallen+1]
                if subs == subs[::-1]: #check if its a palindrome
                    found = True #we can keep going
                    pal = subs
                    break #we can skip to the next size since we found a pal
            if found == False:
                break #we havent found a palindrome at this length
            pallen += 1 #we can go to the next size up
        return pal

class Solution:
    def convert(self, s: str, numRows: int) -> str:
        for i in range(numRows):
            if numRows%(i+1) == 0:
                for x in range(len(s)//(numRows+2)):
                    print(s[i], end='')
                    for l in range(numRows-2):
                        print(" ", end = "")
class Solution:
    def convert(self, s: str, numRows: int) -> str:
        if numRows == 1:
            return s
        rows = [""]*numRows #create a set of rows that are empty

        row = 0 #current row
        direction = 1
        for i in s:
            if row == 0:
                direction = 1
            elif row == numRows-1:
                direction = -1
            rows[row] += i #add the character to the row before checking direciton and updating it
            row += direction #cycle through the rows to add the characters
        return "".join(rows) #joins all the rows into one string

class Solution:
    def reverse(self, x: int) -> int:
        flag = False
        if x < 0:
            x = -x
            flag = True
        x = str(x)
        x = x[::-1]
        x = int(x)
        if flag:
            return -x
        return x

class Solution:
    def isPalindrome(self, x: int) -> bool:
        return str(x)==str(x)[::-1]

class Solution:
    def myAtoi(self, s: str) -> int:
        index = 0
        foundFirst = False
        while not foundFirst and index < len(s):
            foundFirst = s[index] in "0123456789"
            if s[index] in "abcdefghijklmnopqrstuvwxyz": 
                index +=1
                break
            index += 1
        negative = s[index-2] == '-'
        index -=1
        out = '0'
        while index < len(s) and s[index] in "0123456789":
            out += s[index]
            index += 1
        if negative:
            return -int(out)
        else:
            return int(out)

class Solution:
    def isMatch(self, s: str, p: str) -> bool:
        if s == p: return True #simple case
        if len(s) > 1 and len(p) == 1: return False
        for i in s:
            if p[0] != i and p[0] != '.':
                return False
        return True