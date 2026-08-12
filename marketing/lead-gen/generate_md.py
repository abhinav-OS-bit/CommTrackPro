import csv
import sys

def main():
    with open('leads.csv', 'r') as f:
        reader = csv.DictReader(f)
        
        print("# Generated Leads for CommTrackPro Beta Testing\n")
        print("Here is a visual representation of the leads gathered from our Firecrawl scrape.\n")
        print("| Name / Title | Description | Link | Source |")
        print("|---|---|---|---|")
        
        for row in reader:
            title = row['Title/Name'].replace('|', '\\|').replace('\n', ' ')
            desc = row['Description/Summary'].replace('|', '\\|').replace('\n', ' ')
            url = row['Profile/Website URL']
            source = row['Source Query'].replace('site:', '').replace('"', '').replace('|', '\\|').replace('\n', ' ')
            
            print(f"| **{title}** | {desc} | [Visit Profile]({url}) | `{source}` |")

if __name__ == '__main__':
    main()
