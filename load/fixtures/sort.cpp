#include <iostream>
#include <vector>
void merge_sort(std::vector<int>& a, int l, int r) {
  if (r-l < 2) return;
  int m = (l+r)/2;
  merge_sort(a,l,m); merge_sort(a,m,r);
  std::vector<int> b;
  int i=l,j=m;
  while(i<m || j<r) {
    if(j==r || (i<m && a[i]<=a[j])) b.push_back(a[i++]);
    else b.push_back(a[j++]);
  }
  for(int k=l;k<r;++k) a[k]=b[k-l];
}
int main() {
  int n; if (!(std::cin>>n)) return 0;
  std::vector<int> a(n);
  for(auto& x:a) std::cin>>x;
  merge_sort(a,0,n);
  for(int i=0;i<n;++i) std::cout<<(i?" ":"")<<a[i];
  std::cout<<'\n';
}
